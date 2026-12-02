"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { applySignInPreference, clearSignInPreference } from "@/app/sign-in/finish/actions";

export function FinishSignIn({ destination }: { destination: string }) {
  const { isLoaded, sessionId } = useAuth();
  const { signOut } = useClerk();
  const attempt = useRef<{ sessionId: string; retry: number; result: ReturnType<typeof applySignInPreference> } | null>(null);
  const [retry, setRetry] = useState(0);
  const [failure, setFailure] = useState<"remember-failed" | "shared-failed" | "missing" | "unknown" | null>(null);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(destination)}`;
  const buttonStyle = "rounded-lg border border-slate-300 px-4 py-2 font-semibold dark:border-slate-700";

  useEffect(() => {
    if (!sessionId) return;
    if (attempt.current?.sessionId !== sessionId || attempt.current.retry !== retry) {
      attempt.current = { sessionId, retry, result: applySignInPreference() };
    }
    let active = true;
    void attempt.current.result.then(result => {
      if (!active) return;
      if (result === "applied") {
        window.location.replace(destination);
      } else {
        setFailure(result);
      }
    }).catch(() => { if (active) setFailure("unknown"); });
    return () => { active = false; };
  }, [destination, retry, sessionId]);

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
            {failure === "remember-failed"
              ? "We couldn’t extend this sign-in. You can try again or continue with your usual session length."
              : "We couldn’t confirm your session length. Try again or sign out before leaving a shared device."}
          </p>
          <div className="flex flex-wrap gap-2">
            {failure !== "missing" && (
              <button type="button" className={buttonStyle} onClick={() => { setFailure(null); setRetry(value => value + 1); }}>
                Try again
              </button>
            )}
            {failure !== "remember-failed" && (
              <button type="button" className={buttonStyle} onClick={() => void leaveSharedDevice()}>Sign out</button>
            )}
            {(failure === "remember-failed" || failure === "missing") && (
              <button type="button" className={buttonStyle} onClick={async () => {
                await clearSignInPreference().catch(() => undefined);
                window.location.replace(destination);
              }}>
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
