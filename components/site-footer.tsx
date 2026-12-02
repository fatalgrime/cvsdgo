import Link from "next/link";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-5 text-sm text-slate-600 dark:text-slate-300 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p>© {year} Cedar Valley School District.</p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
          <Link className="text-oxford-700 hover:underline dark:text-slate-100" href="/site/terms">
            Terms of Service
          </Link>
          <Link className="text-oxford-700 hover:underline dark:text-slate-100" href="/site/privacy">
            Privacy Policy
          </Link>
          <a
            className="text-deepforest-800 hover:underline dark:text-deepforest-200"
            href="https://cvsd.live"
          >
            District website <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}
