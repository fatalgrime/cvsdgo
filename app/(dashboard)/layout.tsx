import { AnnouncementBanner } from "@/components/announcement-banner";
import { getAnnouncements } from "@/lib/announcements";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { getAccessProfile } from "@/lib/access";
import { SidebarAuth } from "@/components/sidebar-auth";
import { SidebarNav } from "@/components/sidebar-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { CommandPaletteShell } from "@/components/command-palette-shell";
import { MobileNav } from "@/components/mobile-nav";
import { AccessProvider } from "@/components/access-provider";

async function DashboardAnnouncements({ userId, includeStaff }: { userId: string | null; includeStaff: boolean }) {
  const announcements = await getAnnouncements(false, includeStaff).catch((error) => {
    console.error("Unable to load announcement banner", error);
    return null;
  });
  return <AnnouncementBanner key={`${userId ?? "anonymous"}:${includeStaff}`} initial={announcements} />;
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  const access = await getAccessProfile(userId);
  const isStaff = access.canManageLinks || access.canManageReports;
  const sidebarItems = [
    { href: "/", label: "Link Directory" },
    { href: "/site/help", label: "Help" },
    { href: "/site/support", label: isStaff ? "Submissions" : "Report an Issue" },
  ];
  if (access.admin) {
    sidebarItems.splice(2, 1);
    sidebarItems.push({ href: "/site/settings", label: "Settings" });
  }

  return (
    <AccessProvider profile={{ authenticated: Boolean(userId), ...access }}>
    <div className="min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[300] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-oxford-900">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-t-[3px] border-slate-200 border-t-deepforest-700 bg-white dark:border-slate-800 dark:border-t-deepforest-400">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex shrink-0 items-center">
            <Link href="/" className="logo-shell inline-flex items-center rounded-md bg-white px-2 py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500">
              <Image
                src="/cvsd-logo.png"
                alt="Cedar Valley School District"
                width={220}
                height={52}
                className="h-7 w-auto sm:h-9"
                priority
              />
              <span className="ml-2 border-l border-slate-300 pl-2 text-sm font-semibold text-oxford-700 sm:ml-3 sm:pl-3 sm:text-base">
                Go
              </span>
            </Link>
          </div>

          <div className="order-3 flex w-full items-center justify-center sm:order-none sm:w-auto sm:min-w-0 sm:max-w-md sm:flex-1">
            <CommandPaletteShell />
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <MobileNav items={sidebarItems} />
          </div>
        </div>
      </header>

      <Suspense fallback={null}>
        <DashboardAnnouncements userId={userId} includeStaff={access.admin || access.reportStaff} />
      </Suspense>

      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-10 lg:px-8">
        <aside className="hidden border-r border-slate-200 pr-6 dark:border-slate-800 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-auto">
          <div className="py-1">
            <nav aria-label="Main navigation"><SidebarNav items={sidebarItems} /></nav>
            <SidebarAuth />
          </div>
        </aside>

        <main id="main-content" tabIndex={-1} className="min-w-0 scroll-mt-32 pb-10">{children}</main>
      </div>
    </div>
    </AccessProvider>
  );
}
