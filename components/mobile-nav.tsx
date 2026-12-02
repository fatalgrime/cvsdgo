"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { SidebarNav } from "@/components/sidebar-nav";
import { SidebarAuth } from "@/components/sidebar-auth";
import { ContextMenu } from "@/components/context-menu";

type SidebarItem = { href: string; label: string; requiresAuth?: boolean };

export function MobileNav({ items }: { items: SidebarItem[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setIsOpen(false), [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setIsOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return <>
    <ContextMenu />
    <div className="lg:hidden">
      <button type="button" onClick={() => setIsOpen(true)} aria-label="Open navigation menu" aria-haspopup="dialog" aria-expanded={isOpen}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500 dark:hover:bg-slate-800">
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
        <span className="hidden sm:inline">Menu</span>
      </button>
    </div>
    <AccessibleDialog open={isOpen} onClose={() => setIsOpen(false)} ariaLabel="Navigation menu"
      panelClassName="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Navigation</h2>
        <button type="button" onClick={() => setIsOpen(false)} aria-label="Close navigation menu" className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-oxford-500 dark:border-slate-700">
          <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 6 12 12M6 18 18 6" /></svg>
        </button>
      </div>
      <nav aria-label="Main navigation" className="mt-4"><SidebarNav items={items} onNavigate={() => setIsOpen(false)} /></nav>
      <SidebarAuth />
    </AccessibleDialog>
  </>;
}
