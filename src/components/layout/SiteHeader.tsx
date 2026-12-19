"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { LocaleSwitcher } from "./LocaleSwitcher";

export function SiteHeader({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const pathname = usePathname() ?? `/${lang}`;
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { href: `/${lang}`, label: dict.nav.home },
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/stages`, label: dict.nav.stages },
    { href: `/${lang}/news`, label: dict.nav.news },
    { href: `/${lang}/contact`, label: dict.nav.contact },
    { href: `/${lang}/track`, label: dict.nav.trackApplication },
  ];

  const isActive = (href: string) =>
    href === `/${lang}` ? pathname === href : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200/80 bg-white/85 shadow-[0_1px_12px_rgba(13,84,74,0.06)] backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/85">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link href={`/${lang}`} className="flex min-w-0 items-center gap-3" aria-label={dict.site.name}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white shadow-md shadow-teal-900/20">
            <Icon name="cap" className="h-6 w-6" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-lg font-extrabold tracking-tight text-stone-900 dark:text-white">
              {dict.site.name}
            </span>
            <span className="hidden text-xs font-semibold text-teal-700 sm:block dark:text-teal-300">
              {dict.site.tagline}
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Primary" className="ms-auto hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "relative rounded-full px-3.5 py-2 text-[15px] font-semibold transition-colors",
                isActive(link.href)
                  ? "text-teal-800 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-amber-500 dark:text-teal-200"
                  : "text-stone-600 hover:bg-teal-50 hover:text-teal-800 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2 lg:ms-3">
          <ThemeToggle label={dict.admin.nav.theme} />
          <LocaleSwitcher currentLocale={lang} label={dict.nav.switchTo} />
          <Link
            href={`/${lang}/apply`}
            className="hidden min-h-11 items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 font-bold text-stone-950 shadow-md shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 hover:shadow-lg focus-visible:outline-amber-500 sm:inline-flex"
          >
            {dict.nav.applyNow}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? dict.nav.closeMenu : dict.nav.openMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-stone-700 transition-colors hover:bg-teal-50 lg:hidden dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Icon name={menuOpen ? "close" : "menu"} className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen ? (
        <div id="mobile-menu" className="border-t border-stone-200 lg:hidden dark:border-stone-800">
          <nav aria-label="Mobile" className="mx-auto w-full max-w-6xl space-y-1 px-4 py-4 sm:px-6">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  "block rounded-2xl px-4 py-3 text-base font-semibold transition-colors",
                  isActive(link.href)
                    ? "bg-teal-50 text-teal-900 dark:bg-teal-900/30 dark:text-teal-100"
                    : "text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800",
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={`/${lang}/apply`}
              onClick={() => setMenuOpen(false)}
              className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-lg font-bold text-stone-950 shadow-md shadow-amber-500/30 transition-colors hover:bg-amber-400"
            >
              {dict.nav.applyNow}
              <Icon name="arrow" className="h-5 w-5" />
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
