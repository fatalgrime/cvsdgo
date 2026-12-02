"use client";

import { SignIn, useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { REMEMBER_ME_DAYS, SHARED_DEVICE_HOURS, SIGN_IN_PREFERENCE_KEY, signInDestination } from "@/lib/sign-in-session";

export function ClerkSignIn({ returnTo }: { returnTo?: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [remember, setRemember] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [origin, setOrigin] = useState<string>();
  const [storageUnavailable, setStorageUnavailable] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    if (!isLoaded || isSignedIn) return;

    try {
      const rememberOnThisTab = sessionStorage.getItem(SIGN_IN_PREFERENCE_KEY) !== "shared";
      sessionStorage.setItem(SIGN_IN_PREFERENCE_KEY, rememberOnThisTab ? "remember" : "shared");
      setRemember(rememberOnThisTab);
    } catch {
      setStorageUnavailable(true);
    }
  }, [isLoaded, isSignedIn]);

  function changePreference(checked: boolean) {
    setRemember(checked);
    try {
      sessionStorage.setItem(SIGN_IN_PREFERENCE_KEY, checked ? "remember" : "shared");
    } catch {
      setStorageUnavailable(true);
    }
  }

  const destination = signInDestination(returnTo, origin);
  const finish = `/sign-in/finish?returnTo=${encodeURIComponent(destination)}&remember=${remember ? "1" : "0"}`;

  return (
    <>
      <SignIn forceRedirectUrl={finish} signUpForceRedirectUrl={finish} />
      {!isSignedIn && (
        <div className="mx-auto w-full max-w-[25rem] space-y-2 px-4 pb-4 pt-3 text-sm">
          <label className="flex w-fit cursor-pointer items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={remember}
              disabled={!isLoaded || storageUnavailable}
              onChange={event => changePreference(event.target.checked)}
              aria-describedby="shared-device-guidance"
              className="h-4 w-4 accent-oxford-700"
            />
            Remember me
          </label>
          <p id="shared-device-guidance" className="text-slate-600 dark:text-slate-300">
            Uncheck if using a public or shared device.
          </p>
          {storageUnavailable && <p role="status">Your browser blocks sign-in preferences. Sign out when you finish on a shared device.</p>}
          <button type="button" aria-haspopup="dialog" onClick={() => setHelpOpen(true)} className="font-semibold underline underline-offset-4">
            Learn more
          </button>
        </div>
      )}
      <AccessibleDialog open={helpOpen} onClose={() => setHelpOpen(false)} ariaLabel="About Remember me">
        <h2 className="text-xl font-semibold">About Remember me</h2>
        <div className="mt-3 space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <p>On a device you trust, leave Remember me checked. You can stay signed in for up to {REMEMBER_ME_DAYS} days.</p>
          <p>On a public or shared device, uncheck it to limit this sign-in to {SHARED_DEVICE_HOURS} hour. Sign out when you finish, even if you plan to close the browser.</p>
          <p>Your session can end sooner if you’re inactive, sign out, or clear your browser’s cookies.</p>
        </div>
        <button type="button" onClick={() => setHelpOpen(false)} className="mt-5 rounded-lg bg-oxford-700 px-4 py-2 text-sm font-semibold text-white">
          Close
        </button>
      </AccessibleDialog>
    </>
  );
}
