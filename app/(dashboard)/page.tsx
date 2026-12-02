import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkDashboard } from "@/components/link-dashboard";
import { getAllRedirects } from "@/lib/redirects";

export const metadata: Metadata = {
  title: "Official Link Directory",
  description: "Find and share official Cedar Valley School District short links.",
  alternates: { canonical: "/" },
};

async function DirectoryLinks() {
  return <LinkDashboard links={await getAllRedirects()} />;
}

export default function HomePage() {
  return (
    <section className="space-y-8 sm:space-y-10">
      <header className="border-b border-slate-200 pb-6 pt-1 dark:border-slate-800 sm:pb-8">
        <h1 className="font-serif text-[2rem] font-semibold leading-tight tracking-tight sm:text-[2.75rem]">
          Official Link Directory
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
          Find and share official Cedar Valley School District links.
        </p>
      </header>

      <Suspense fallback={<p className="panel p-5 text-sm" role="status">Loading district links…</p>}>
        <DirectoryLinks />
      </Suspense>
    </section>
  );
}
