"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";

/** Switches the /ar ↔ /en prefix while keeping the rest of the path. */
export function LocaleSwitcher({ currentLocale, label }: { currentLocale: Locale; label: string }) {
  const pathname = usePathname() ?? `/${currentLocale}`;
  const other: Locale = currentLocale === "ar" ? "en" : "ar";
  const rest = pathname.replace(new RegExp(`^/(${locales.join("|")})`), "");
  const href = `/${other}${rest === "/" ? "" : rest}`;

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-full border border-zinc-300 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
    >
      {label}
    </Link>
  );
}
