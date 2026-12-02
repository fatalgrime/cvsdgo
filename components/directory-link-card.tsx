"use client";

import Link from "next/link";
import type { RedirectRow } from "@/lib/types";
import { LazyQrCodeDialog } from "@/components/lazy-qr-code-dialog";

type DirectoryLinkCardProps = {
  link: RedirectRow;
  copied: boolean;
  onCopy: (slug: string) => void;
};

export function DirectoryLinkCard({ link, copied, onCopy }: DirectoryLinkCardProps) {
  const shortName = `go.cvsd.live/${link.slug}`;
  const title = link.description?.trim() || link.slug;

  return (
    <article className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5">
      <div className="min-w-0">
        <h3 className="text-[0.9375rem] font-semibold leading-snug">
          <Link
            href={`/${link.slug}`}
            className="inline-flex max-w-full items-baseline gap-2 rounded-sm text-deepforest-800 hover:underline hover:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500 dark:text-deepforest-100"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="relative top-0.5 h-3.5 w-3.5 shrink-0 text-deepforest-600 dark:text-deepforest-300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17 17 7M7 7h10v10" />
            </svg>
          </Link>
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
          <span className="min-w-0 [overflow-wrap:anywhere]">{shortName}</span>
          {link.is_locked && (
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              Locked
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          onClick={() => onCopy(link.slug)}
          type="button"
          className="directory-action min-w-[4.75rem] justify-center"
          aria-label={`${copied ? "Copied" : "Copy link"} ${shortName}`}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <LazyQrCodeDialog slug={link.slug} description={link.description ?? undefined} url={link.url} />
      </div>
    </article>
  );
}
