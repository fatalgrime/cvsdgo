export default function Loading() {
  return (
    <section className="space-y-8 sm:space-y-10" aria-busy="true" aria-live="polite">
      <div className="border-b border-slate-200 pb-6 pt-1 dark:border-slate-800 sm:pb-8">
        <div className="h-10 w-72 max-w-full rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700 sm:h-12" />
        <div className="mt-3 h-5 w-full max-w-sm rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800" />
      </div>

      <p className="sr-only">Loading the link directory…</p>
      <div className="panel divide-y divide-slate-200 motion-safe:animate-pulse dark:divide-slate-800" aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="space-y-2 px-4 py-5 sm:px-5">
            <div className="h-4 w-36 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-3 w-52 max-w-full rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    </section>
  );
}
