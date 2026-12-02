"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { applySignInPreference } from "@/app/sign-in/finish/actions";
import { SIGN_IN_PREFERENCE_KEY } from "@/lib/sign-in-session";

function clearPreference() {
  try { sessionStorage.removeItem(SIGN_IN_PREFERENCE_KEY); } catch { /* Storage is optional. */ }
}

export function FinishSignIn({ remember, destination }: { remember: boolean; destination: string }) {
  const { isLoaded, sessionId } = useAuth();
  const { signOut } = useClerk();
  const attempt = useRef<{ sessionId: string; retry: number; result: Promise<boolean> } | null>(null);
  const [retry, setRetry] = useState(0);
  const [failure, setFailure] = useState<"remember" | "shared" | null>(null);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(destination)}`;
  const buttonStyle = "rounded-lg border border-slate-300 px-4 py-2 font-semibold dark:border-slate-700";

  useEffect(() => {
    if (!sessionId) return;
    let preference: string | null = null;
    try {
      preference = sessionStorage.getItem(SIGN_IN_PREFERENCE_KEY);
    } catch { /* A completion URL alone cannot change the active session. */ }
    if (preference !== "shared" && preference !== "remember") {
      setFailure(remember ? "remember" : "shared");
      return;
    }
    const useRemember = preference === "remember";

    if (attempt.current?.sessionId !== sessionId || attempt.current.retry !== retry) {
      attempt.current = { sessionId, retry, result: applySignInPreference(useRemember).catch(() => false) };
    }
    let active = true;
    void attempt.current.result.then(applied => {
      if (!active) return;
      if (applied) {
        clearPreference();
        window.location.replace(destination);
      } else {
        setFailure(useRemember ? "remember" : "shared");
      }
    });
    return () => { active = false; };
  }, [destination, remember, retry, sessionId]);

  async function leaveSharedDevice() {
    if (!sessionId) return;
    setSignOutFailed(false);
    try {
      await signOut({ sessionId, redirectUrl: signInUrl });
    } catch {
      setSignOutFailed(true);
    }
  }

  return (
    <section className="panel w-full max-w-md space-y-4 p-6 text-sm">
      <h1 className="text-xl font-semibold">Finishing sign-in</h1>
      {isLoaded && !sessionId ? (
        <Link href={signInUrl} className="font-semibold underline">Return to sign-in</Link>
      ) : failure ? (
        <>
          <p role="alert">
            {failure === "shared"
              ? "We couldn’t shorten this session for a shared device. Try again or sign out before leaving."
              : "We couldn’t extend this sign-in. You can try again or continue with your usual session length."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonStyle} onClick={() => { setFailure(null); setRetry(value => value + 1); }}>
              Try again
            </button>
            {failure === "shared" ? (
              <button type="button" className={buttonStyle} onClick={() => void leaveSharedDevice()}>Sign out</button>
            ) : (
              <button type="button" className={buttonStyle} onClick={() => { clearPreference(); window.location.replace(destination); }}>
                Continue
              </button>
            )}
          </div>
          {signOutFailed && <p role="alert">Sign-out failed. Please try again before leaving this device.</p>}
        </>
      ) : (
        <p role="status">Applying your sign-in preference…</p>
      )}
    </section>
  );
}
