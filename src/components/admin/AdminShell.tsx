"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { UserRole } from "@prisma/client";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { hasPermission, type Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  permission: Permission;
}

export function AdminShell({
  lang,
  dict,
  user,
  defaultCollapsed,
  children,
}: {
  lang: Locale;
  dict: Dictionary;
  user: { fullName: string; email: string; role: UserRole };
  defaultCollapsed: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? `/${lang}/admin`;
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer with Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);
  const nav = dict.admin.nav;

  const items: NavItem[] = [
    { href: `/${lang}/admin`, label: nav.dashboard, icon: "grid", permission: "dashboard:view" },
    { href: `/${lang}/admin/students`, label: nav.students, icon: "users", permission: "students:view" },
    { href: `/${lang}/admin/applications`, label: nav.applications, icon: "file", permission: "applications:view" },
    { href: `/${lang}/admin/grades`, label: nav.grades, icon: "book", permission: "grades:manage" },
    { href: `/${lang}/admin/classes`, label: nav.classes, icon: "library", permission: "classes:manage" },
    { href: `/${lang}/admin/years`, label: nav.years, icon: "calendar", permission: "years:manage" },
    { href: `/${lang}/admin/announcements`, label: nav.announcements, icon: "megaphone", permission: "announcements:manage" },
    { href: `/${lang}/admin/audit-logs`, label: nav.auditLog, icon: "shield", permission: "audit:view" },
    { href: `/${lang}/admin/settings`, label: nav.settings, icon: "settings", permission: "settings:manage" },
  ];
  const visibleItems = items.filter((item) => hasPermission(user, item.permission));

  const isActive = (href: string) =>
    href === `/${lang}/admin` ? pathname === href : pathname.startsWith(href);

  const initials = user.fullName.trim().slice(0, 2).toUpperCase();

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      document.cookie = `sidebar_collapsed=${next ? "1" : "0"}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] dark:bg-stone-950">
      {/* Mobile overlay */}
      {mobileOpen ? (
        <button
          type="button"
          aria-label={nav.menu}
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-stone-950/50 lg:hidden"
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex flex-col border-e border-stone-200 bg-white transition-all duration-300 dark:border-stone-800 dark:bg-stone-900",
          "w-72",
          collapsed ? "lg:w-[76px]" : "lg:w-[260px]",
          mobileOpen ? "translate-x-0 rtl:translate-x-0" : "-translate-x-full rtl:translate-x-full lg:translate-x-0 lg:rtl:translate-x-0",
        )}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-stone-100 px-4 py-4 dark:border-stone-800">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white shadow-md shadow-teal-900/20">
            <Icon name="cap" className="h-6 w-6" />
          </span>
          {!collapsed ? (
            <span className="min-w-0 leading-tight lg:block">
              <span className="block truncate font-extrabold tracking-tight text-stone-900 dark:text-white">
                {dict.site.name}
              </span>
              <span className="text-xs font-bold tracking-wide text-teal-700 uppercase dark:text-teal-300">
                {nav.dashboard}
              </span>
            </span>
          ) : null}
          <button
            type="button"
            aria-label={nav.menu}
            onClick={() => setMobileOpen(false)}
            className="ms-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 lg:hidden dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav aria-label={nav.dashboard} className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2.5 font-bold transition-colors",
                  active
                    ? "bg-teal-700 text-white shadow-md shadow-teal-900/20"
                    : "text-stone-600 hover:bg-teal-50 hover:text-teal-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white",
                )}
              >
                <Icon name={item.icon} className="h-5 w-5 shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
                {collapsed ? <span className="sr-only">{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        {/* Collapse (desktop) */}
        <div className="hidden border-t border-stone-100 p-3 lg:block dark:border-stone-800">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? nav.expand : nav.collapse}
            title={collapsed ? nav.expand : nav.collapse}
            className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 font-bold text-stone-600 transition-colors hover:bg-teal-50 hover:text-teal-900 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <span className={cn("shrink-0 transition-transform duration-300 rtl:-scale-x-100", collapsed && "rotate-180")}>
              <Icon name="chevron" className="h-5 w-5" />
            </span>
            {!collapsed ? <span>{nav.collapse}</span> : <span className="sr-only">{nav.expand}</span>}
          </button>
        </div>

        {/* User */}
        <div className="border-t border-stone-100 p-3 dark:border-stone-800">
          <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 font-extrabold text-stone-950">
              {initials}
            </span>
            {!collapsed ? (
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-extrabold text-stone-900 dark:text-white">{user.fullName}</span>
                <span className="block truncate text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {dict.admin.roles[user.role]}
                </span>
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex gap-1">
            <Link
              href={`/${lang}`}
              title={nav.viewSite}
              className={cn(
                "inline-flex min-h-10 flex-1 items-center gap-2 rounded-xl px-3 text-sm font-bold text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800",
                collapsed && "justify-center px-0",
              )}
            >
              <Icon name="globe" className="h-4 w-4 shrink-0" />
              {!collapsed ? nav.viewSite : <span className="sr-only">{nav.viewSite}</span>}
            </Link>
            <form method="post" action="/api/auth/logout" title={nav.logout}>
              <input type="hidden" name="lang" value={lang} />
              <button
                type="submit"
                aria-label={nav.logout}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl px-3 text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
              >
                <Icon name="logout" className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Content column */}
      <div className={cn("transition-all duration-300", collapsed ? "lg:ps-[76px]" : "lg:ps-[260px]")}>
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-stone-200 bg-[#faf9f6]/85 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-stone-800 dark:bg-stone-950/85">
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={nav.menu}
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-300 text-stone-700 lg:hidden dark:border-stone-700 dark:text-stone-200"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
          <span className="font-extrabold text-stone-900 dark:text-white">{dict.site.shortName}</span>
          <div className="ms-auto flex items-center gap-2">
            <ThemeToggle label={nav.theme} />
            <span className="hidden items-center gap-2.5 sm:flex">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500 font-extrabold text-stone-950">
                {initials}
              </span>
              <span className="leading-tight">
                <span className="block max-w-40 truncate font-bold text-stone-900 dark:text-white">{user.fullName}</span>
                <span className="block text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {dict.admin.roles[user.role]}
                </span>
              </span>
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
