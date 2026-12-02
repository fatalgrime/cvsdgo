"use client";

import { SignIn, useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { REMEMBER_ME_DAYS, SHARED_DEVICE_HOURS, SIGN_IN_PREFERENCE_COOKIE, SIGN_IN_PREFERENCE_PATH, readSignInPreference, signInDestination } from "@/lib/sign-in-session";

function readPreference() {
  const prefix = `${SIGN_IN_PREFERENCE_COOKIE}=`;
  return readSignInPreference(document.cookie.split(";").map(cookie => cookie.trim()).find(cookie => cookie.startsWith(prefix))?.slice(prefix.length));
}

function savePreference(remember: boolean) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SIGN_IN_PREFERENCE_COOKIE}=${remember ? "remember" : "shared"}; Path=${SIGN_IN_PREFERENCE_PATH}; Max-Age=3600; SameSite=Lax${secure}`;
    return readPreference() === remember;
  } catch {
    return false;
  }
}

export function ClerkSignIn({ returnTo }: { returnTo?: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [remember, setRemember] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    setOrigin(window.location.origin);
    if (isSignedIn) return;
    try {
      const preference = readPreference() ?? true;
      setRemember(preference);
      setStorageUnavailable(!savePreference(preference));
    } catch {
      setStorageUnavailable(true);
    }
  }, [isLoaded, isSignedIn]);

  function changePreference(checked: boolean) {
    if (savePreference(checked)) setRemember(checked);
    else setStorageUnavailable(true);
  }

  const destination = signInDestination(returnTo, origin ?? undefined);
  const finish = `/sign-in/finish?returnTo=${encodeURIComponent(destination)}`;

  return (
    <>
      {origin && <SignIn forceRedirectUrl={finish} signUpForceRedirectUrl={finish} />}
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
