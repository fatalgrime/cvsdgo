"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { REMEMBER_ME_DAYS, SHARED_DEVICE_HOURS, SIGN_IN_PREFERENCE_COOKIE, SIGN_IN_PREFERENCE_PATH, readSignInPreference } from "@/lib/sign-in-session";

const HOUR = 60 * 60 * 1000;
const SIGN_IN_WINDOW = 15 * 60 * 1000;

export async function clearSignInPreference(): Promise<void> {
  (await cookies()).set(SIGN_IN_PREFERENCE_COOKIE, "", { path: SIGN_IN_PREFERENCE_PATH, maxAge: 0, sameSite: "lax" });
}

export async function applySignInPreference(): Promise<"applied" | "missing" | "remember-failed" | "shared-failed"> {
  const remember = readSignInPreference((await cookies()).get(SIGN_IN_PREFERENCE_COOKIE)?.value);
  if (remember === null) return "missing";
  const failed = remember ? "remember-failed" : "shared-failed";
  try {
    const { userId, sessionId, actor } = await auth();
    if (!userId || !sessionId || actor) return failed;

    const { sessions } = await clerkClient();
    const session = await sessions.getSession(sessionId);
    const age = Date.now() - session.createdAt;
    if (session.userId !== userId || session.status !== "active" || !(age >= 0 && age <= SIGN_IN_WINDOW)) {
      return failed;
    }

    const limit = session.createdAt + (remember ? REMEMBER_ME_DAYS * 24 : SHARED_DEVICE_HOURS) * HOUR;
    if (remember ? session.expireAt >= limit : session.expireAt <= limit) {
      await clearSignInPreference();
      return "applied";
    }

    // This version of the Clerk SDK does not expose the session update endpoint.
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) return failed;
    const response = await fetch(`https://api.clerk.com/v1/sessions/${encodeURIComponent(sessionId)}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Clerk-API-Version": "2026-08-20",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expire_at: new Date(limit).toISOString() }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null) as { errors?: { code?: string }[] } | null;
      console.error("Clerk session expiry update failed", response.status, error?.errors?.[0]?.code);
      return failed;
    }
    await clearSignInPreference();
    return "applied";
  } catch {
    console.error("Unable to apply the sign-in session preference");
    return failed;
  }
}
