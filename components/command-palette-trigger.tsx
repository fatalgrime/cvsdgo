"use client";

import { useEffect, useState } from "react";

type CommandPaletteTriggerProps = {
  onOpen?: () => void;
};

export function CommandPaletteTrigger({ onOpen }: CommandPaletteTriggerProps) {
  const [shortcutKey, setShortcutKey] = useState("⌘K");

  useEffect(() => {
    if (typeof window !== "undefined" && !navigator.platform.toUpperCase().includes("MAC")) {
      setShortcutKey("Ctrl+K");
    }
  }, []);

  function handleOpen() {
    if (onOpen) {
      onOpen();
      return;
    }
    window.dispatchEvent(new CustomEvent("cvsdgo:open-command-palette"));
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      className="group flex h-11 w-full items-center justify-between rounded-md border border-slate-300 bg-slate-50 px-3 text-sm text-slate-600 transition-colors hover:border-deepforest-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxford-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-deepforest-300"
      aria-label="Search links and pages"
      aria-haspopup="dialog"
    >
      <div className="flex items-center gap-2.5 overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-oxford-600 dark:group-hover:text-oxford-300"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        <span className="truncate font-medium">Search links and pages</span>
      </div>
      <kbd aria-hidden="true" className="ml-2 hidden shrink-0 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-600 sm:inline dark:border-slate-700 dark:text-slate-300">
        {shortcutKey}
      </kbd>
    </button>
  );
}
