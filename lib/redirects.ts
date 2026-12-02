import { getSql, hasDatabaseUrl } from "@/lib/db";
import { unstable_cache } from "next/cache";
import type { RedirectRow } from "@/lib/types";
import { ensureLinkSchema } from "@/lib/link-schema";

async function selectPublicRedirects(): Promise<RedirectRow[]> {
  const sql = getSql();
  return (await sql`
    SELECT
      r.id,
      r.slug,
      CASE WHEN r.is_locked THEN '' ELSE r.url END AS url,
      r.description,
      r.click_count::double precision AS click_count,
      r.is_locked,
      r.release_at,
      r.expires_at,
      r.qr_code_access_enabled,
      r.folder_id,
      f.name AS folder_name,
      f.is_public AS folder_is_public,
      f.sort_order AS folder_sort_order
    FROM redirects r
    LEFT JOIN link_folders f ON f.id = r.folder_id
    WHERE r.folder_id IS NULL OR f.is_public IS DISTINCT FROM false
    ORDER BY COALESCE(f.sort_order, 0), COALESCE(f.name, ''), r.slug ASC;
  `) as RedirectRow[];
}

async function fetchRedirectsFromDb(): Promise<RedirectRow[]> {
  try {
    return await selectPublicRedirects();
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code !== "42P01" && code !== "42703") throw error;

    // Older databases may still need the schema upgrade on their first read.
    await ensureLinkSchema();
    return selectPublicRedirects();
  }
}

const getAllRedirectsCached = unstable_cache(
  async (): Promise<RedirectRow[]> => {
    return fetchRedirectsFromDb();
  },
  ["redirects:public:v2"],
  { revalidate: 60, tags: ["redirects"] }
);

export async function getAllRedirects(): Promise<RedirectRow[]> {
  if (!hasDatabaseUrl()) {
    return [];
  }
  let cached: RedirectRow[];
  try {
    cached = await getAllRedirectsCached();
  } catch (err) {
    console.error("Cache read failed in getAllRedirects:", err);
    try {
      cached = await fetchRedirectsFromDb();
    } catch (error) {
      console.error("Error loading redirects from DB:", error);
      return [];
    }
  }

  // Sanitize at the public boundary too, including results from the cache.
  const now = Date.now();
  return cached.filter((link) => {
    const release = link.release_at == null ? -Infinity : new Date(link.release_at).getTime();
    const expires = link.expires_at == null ? Infinity : new Date(link.expires_at).getTime();
    return release <= now && expires > now;
  }).map((link) => link.is_locked ? { ...link, url: "" } : link);
}

export type RedirectDestinationInfo = {
  url: string;
  is_locked: boolean;
  password_hash: string | null;
  release_at: string | Date | null;
  expires_at: string | Date | null;
};

export async function getRedirectBySlug(rawSlug: string): Promise<RedirectDestinationInfo | null> {
  if (!hasDatabaseUrl()) return null;
  const slug = rawSlug.trim().toLowerCase();
  if (!slug) return null;
  const sql = getSql();
  try {
    const rows = (await sql`
      SELECT url, is_locked, password_hash, release_at, expires_at
      FROM redirects
      WHERE slug = ${slug}
      LIMIT 1;
    `) as RedirectDestinationInfo[];
    return rows[0] ?? null;
  } catch (error) {
    console.error("Error fetching redirect by slug:", error);
    return null;
  }
}

export async function recordClick(rawSlug: string): Promise<void> {
  if (!hasDatabaseUrl()) return;
  const slug = rawSlug.trim().toLowerCase();
  if (!slug) return;
  const sql = getSql();
  try {
    await sql`
      UPDATE redirects
      SET click_count = COALESCE(click_count, 0) + 1
      WHERE slug = ${slug};
    `;
  } catch (err) {
    console.error("Failed to record click for slug:", slug, err);
  }
}
