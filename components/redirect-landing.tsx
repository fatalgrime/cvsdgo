"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { SiteBrand } from "@/components/site-brand";
import { ThemeToggle } from "@/components/theme-toggle";

type RedirectResponse = {
  destinationUrl: string | null;
  locked?: boolean;
  inactive?: boolean;
  reason?: "scheduled" | "expired";
  canOverride?: boolean;
};

function isValidRedirectUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function RedirectShell({ children, slug }: { children: ReactNode; slug: string }) {
  return (
    <>
      <header className="border-b border-t-[3px] border-slate-200 border-t-deepforest-700 bg-white dark:border-slate-800 dark:border-t-deepforest-400">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-2 sm:px-6 sm:py-3 lg:px-8">
          <SiteBrand />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-10 sm:px-6 sm:pt-16">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-deepforest-800 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500 dark:text-deepforest-100">
          <span aria-hidden="true">←</span> Link directory
        </Link>
        <section className="panel mt-3 px-5 py-6 sm:p-8">
          <p className="mb-3 text-sm text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">go.cvsd.live/{slug}</p>
          {children}
        </section>
      </main>
    </>
  );
}

export function RedirectLanding() {
  const slug = useParams<{ slug: string }>()?.slug ?? "";
  const [destinationUrl, setDestinationUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [canOverride, setCanOverride] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [inactiveReason, setInactiveReason] = useState<RedirectResponse["reason"] | null>(null);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    async function loadDestination() {
      try {
        setIsLoading(true);
        setIsLocked(false);
        setCanOverride(false);
        setInactiveReason(null);
        const response = await fetch(`/api/redirect/${slug}`, { signal: controller.signal });
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as RedirectResponse | null;
          if (data?.inactive) setInactiveReason(data.reason ?? "scheduled");
          setDestinationUrl(null);
          return;
        }
        const data = (await response.json()) as RedirectResponse;
        if (data.locked) {
          setIsLocked(true);
          setCanOverride(Boolean(data.canOverride));
          setDestinationUrl(null);
        } else if (isValidRedirectUrl(data.destinationUrl)) {
          setDestinationUrl(data.destinationUrl);
          window.location.replace(data.destinationUrl);
        } else {
          setDestinationUrl(null);
        }
      } catch (error) {
        if ((error as { name?: string }).name !== "AbortError") {
          setDestinationUrl(null);
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void loadDestination();
    return () => controller.abort();
  }, [slug]);

  async function readError(response: Response): Promise<RedirectResponse | string | null> {
    return (response.headers.get("content-type") ?? "").includes("application/json")
      ? ((await response.json().catch(() => null)) as RedirectResponse | null)
      : response.text().catch(() => "");
  }

  async function finishRedirect(response: Response, fallbackMessage: string) {
    if (!response.ok) {
      const payload = await readError(response);
      if (typeof payload === "object" && payload?.inactive) {
        setInactiveReason(payload.reason ?? "scheduled");
        setIsLocked(false);
        setDestinationUrl(null);
        return;
      }
      throw new Error((typeof payload === "string" && payload) || fallbackMessage);
    }
    const data = (await response.json()) as RedirectResponse;
    if (!isValidRedirectUrl(data.destinationUrl)) throw new Error("This link has an invalid destination.");
    setIsLocked(false);
    setDestinationUrl(data.destinationUrl);
    window.location.replace(data.destinationUrl);
  }

  async function handleUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!password.trim()) {
      setPasswordError("Enter the password to continue.");
      return;
    }
    setIsUnlocking(true);
    setPasswordError(null);
    try {
      const response = await fetch(`/api/redirect/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      await finishRedirect(response, "That password is not correct. Try again.");
    } catch (error) {
      setPasswordError((error as Error).message || "That password is not correct. Try again.");
    } finally {
      setIsUnlocking(false);
    }
  }

  async function handleOverride() {
    setIsUnlocking(true);
    setPasswordError(null);
    try {
      const response = await fetch(`/api/redirect/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ override: true }) });
      await finishRedirect(response, "Unable to override this link right now.");
      setCanOverride(false);
    } catch (error) {
      setPasswordError((error as Error).message || "Unable to override this link right now.");
    } finally {
      setIsUnlocking(false);
    }
  }

  if (isLoading || destinationUrl) {
    const destinationHost = destinationUrl ? new URL(destinationUrl).host : null;

    return (
      <RedirectShell slug={slug}>
        <h1 className="font-serif text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-3xl">
          Opening your link
        </h1>
        {destinationHost && (
          <dl className="mt-5 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
            <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">Destination</dt>
            <dd className="mt-0.5 text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">{destinationHost}</dd>
          </dl>
        )}
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
            <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-deepforest-200 border-t-deepforest-700 motion-safe:animate-spin dark:border-deepforest-700 dark:border-t-deepforest-200" />
            {destinationUrl ? "Redirecting automatically…" : "Checking the short link…"}
          </p>
          {destinationUrl && (
            <a
              href={destinationUrl}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-deepforest-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-deepforest-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deepforest-500 dark:bg-deepforest-200 dark:text-deepforest-900 dark:hover:bg-deepforest-100 dark:focus-visible:outline-deepforest-300"
            >
              Continue to destination
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </a>
          )}
        </div>
      </RedirectShell>
    );
  }

  if (isLocked) {
    return (
      <RedirectShell slug={slug}>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Enter the password</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">This short link requires a password.</p>
        <form onSubmit={handleUnlock} className="mt-6">
          <label htmlFor="link-password" className="text-sm font-semibold text-oxford-700 dark:text-slate-200">Password</label>
          <div className={`mt-2 flex h-12 items-center rounded-md border bg-white focus-within:ring-2 dark:bg-slate-950 ${passwordError ? "border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/15" : "border-slate-300 focus-within:border-deepforest-500 focus-within:ring-deepforest-500/20 dark:border-slate-700"}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-3 h-4 w-4 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
            <input id="link-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => { setPassword(event.target.value); if (passwordError) setPasswordError(null); }} autoComplete="current-password" autoFocus aria-invalid={Boolean(passwordError)} aria-describedby={passwordError ? "password-error" : "password-help"} placeholder="Enter link password" className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-oxford-700 outline-none dark:text-slate-100" />
            <button type="button" onClick={() => setShowPassword((shown) => !shown)} className="mr-1 rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-oxford-700 dark:hover:bg-slate-800 dark:hover:text-slate-100" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button>
          </div>
          <p id="password-help" className="mt-2 text-xs text-slate-500">Passwords are case-sensitive.</p>
          {passwordError && <div id="password-error" role="alert" aria-live="polite" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"><svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/></svg>{passwordError}</div>}
          <button type="submit" disabled={isUnlocking} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-deepforest-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-deepforest-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deepforest-500 disabled:cursor-wait disabled:opacity-65">
            {isUnlocking ? "Checking password…" : "Continue"}
          </button>
          {canOverride && <button type="button" onClick={() => void handleOverride()} disabled={isUnlocking} className="directory-action mt-3 w-full justify-center text-sm disabled:opacity-60">Continue with administrator access</button>}
        </form>
      </RedirectShell>
    );
  }

  const state = inactiveReason === "scheduled"
    ? { title: "This link is not available yet", body: "The destination has a scheduled release time. Please check back later." }
    : inactiveReason === "expired"
      ? { title: "This link has expired", body: "Contact the district if you still need access." }
      : { title: "We couldn’t find this link", body: "Check the short link for a typo or look for the resource in the directory." };

  return (
    <RedirectShell slug={slug}>
      <h1 className="font-serif text-3xl font-semibold tracking-tight">{state.title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{state.body}</p>
    </RedirectShell>
  );
}
