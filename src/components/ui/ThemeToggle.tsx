"use client";

import { Icon } from "./icons";

/**
 * Dark/light toggle. The initial class is applied pre-hydration by the
 * theme-init script in the root layout; this button flips it and persists
 * the choice. Icons swap via the CSS `dark:` variant (no state needed).
 */
export function ThemeToggle({ label }: { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const root = document.documentElement;
        const next = !root.classList.contains("dark");
        root.classList.toggle("dark", next);
        try {
          localStorage.setItem("school-theme", next ? "dark" : "light");
        } catch {
          // storage unavailable — class toggle still applies for this session
        }
      }}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-300 text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
    >
      <span className="dark:hidden">
        <Icon name="moon" className="h-5 w-5" />
      </span>
      <span className="hidden dark:block">
        <Icon name="sun" className="h-5 w-5" />
      </span>
    </button>
  );
}
