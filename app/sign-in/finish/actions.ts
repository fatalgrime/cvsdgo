"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { REMEMBER_ME_DAYS, SHARED_DEVICE_HOURS } from "@/lib/sign-in-session";

const HOUR = 60 * 60 * 1000;
const SIGN_IN_WINDOW = 15 * 60 * 1000;

export async function applySignInPreference(remember: boolean): Promise<boolean> {
  if (typeof remember !== "boolean") return false;

  try {
    const { userId, sessionId, actor } = await auth();
    if (!userId || !sessionId || actor) return false;

    const { sessions } = await clerkClient();
    const session = await sessions.getSession(sessionId);
    const age = Date.now() - session.createdAt;
    if (session.userId !== userId || session.status !== "active" || !(age >= 0 && age <= SIGN_IN_WINDOW)) {
      return false;
    }

    const limit = session.createdAt + (remember ? REMEMBER_ME_DAYS * 24 : SHARED_DEVICE_HOURS) * HOUR;
    if (session.expireAt === limit || (!remember && session.expireAt < limit)) return true;

    // This version of the Clerk SDK does not expose the session update endpoint.
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) return false;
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
    if (!response.ok) console.error("Clerk session expiry update failed", response.status);
    return response.ok;
  } catch {
    console.error("Unable to apply the sign-in session preference");
    return false;
  }
}
