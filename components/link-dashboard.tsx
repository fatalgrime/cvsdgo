"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { RedirectRow } from "@/lib/types";
import { CopyLinkFeedback, useCopyLink } from "@/components/copy-link-feedback";
import { DirectoryLinkCard } from "@/components/directory-link-card";

type LinkDashboardProps = {
  links: RedirectRow[];
};

export function LinkDashboard({ links }: LinkDashboardProps) {
  const router = useRouter();
  const copy = useCopyLink();
  const [isDirectoryUpdated, setIsDirectoryUpdated] = useState(false);

  useEffect(() => {
    const handleRefreshEvent = () => {
      router.refresh();
      setIsDirectoryUpdated(true);
      window.setTimeout(() => setIsDirectoryUpdated(false), 1800);
    };

    window.addEventListener("cvsdgo:refresh-directory", handleRefreshEvent);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("cvsdgo");
      channel.addEventListener("message", (event) => {
        if (event.data === "refresh-directory") {
          handleRefreshEvent();
        }
      });
    }

    return () => {
      window.removeEventListener("cvsdgo:refresh-directory", handleRefreshEvent);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (channel) {
        channel.close();
      }
    };
  }, [router]);

  const groupedLinks = useMemo(() => {
    const groups = new Map<string, { title: string; links: RedirectRow[]; folderSortOrder?: number | null }>();
    for (const link of links) {
      const key = link.folder_id ? `folder:${link.folder_id}` : "folder:none";
      if (!groups.has(key)) {
        groups.set(key, {
          title: link.folder_name?.trim() ? link.folder_name : "General",
          links: [],
          folderSortOrder: link.folder_sort_order ?? null,
        });
      }
      groups.get(key)?.links.push(link);
    }
    const hasPolicyText = (link: RedirectRow) => {
      const text = `${link.slug} ${link.description ?? ""} ${link.url}`.toLowerCase();
      return text.includes("policy") || text.includes("policies");
    };

    return Array.from(groups.entries())
      .map(([key, group]) => {
        const sorted = [...group.links].sort((a, b) => a.slug.localeCompare(b.slug));
        if (group.title.toLowerCase() === "general") {
          sorted.sort((a, b) => {
            const aIsPolicy = hasPolicyText(a) ? 0 : 1;
            const bIsPolicy = hasPolicyText(b) ? 0 : 1;
            if (aIsPolicy !== bIsPolicy) return aIsPolicy - bIsPolicy;
            return a.slug.localeCompare(b.slug);
          });
        }
        return { key, ...group, links: sorted };
      })
      .sort((a, b) => {
        const aSort = a.folderSortOrder ?? -1;
        const bSort = b.folderSortOrder ?? -1;
        if (aSort !== bSort) return aSort - bSort;
        if (a.title.toLowerCase() === "general") return -1;
        if (b.title.toLowerCase() === "general") return 1;
        return a.title.localeCompare(b.title);
      });
  }, [links]);

  return (
    <section className="w-full pb-6">
      <CopyLinkFeedback {...copy} />
      <div className="space-y-10">
        {groupedLinks.map((group) => (
          <section key={group.key} className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                {group.title}
              </h2>
              <span className="shrink-0 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {group.links.length} {group.links.length === 1 ? "link" : "links"}
              </span>
            </div>

            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800">
              {group.links.map((link) => (
                <li key={link.id}>
                  <DirectoryLinkCard link={link} copied={copy.copiedSlug === link.slug} onCopy={copy.copyLink} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {links.length === 0 && (
        <div className="panel p-5 sm:p-6" role="status">
          <p className="text-lg font-semibold">No public links to show</p>
          <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-400">
            The directory may be temporarily empty, or its links may not be published to a public folder. Please check back later or contact district support if you need help finding a resource.
          </p>
        </div>
      )}

      {isDirectoryUpdated && (
        <div role="status" aria-live="polite" className="fixed bottom-6 right-6 z-50 rounded-full border border-oxford-300 bg-white px-4 py-2 text-sm font-semibold text-oxford-700 shadow-lg shadow-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          Directory updated
        </div>
      )}
    </section>
  );
}
