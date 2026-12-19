import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY, SCHOOL_PHONE_HREF, SOCIAL_LINKS } from "@/lib/site";
import { Icon } from "@/components/ui/icons";

/** Copyright line with a fresh year per request (Cache Components: io() + Suspense). */
async function CopyrightLine({ template }: { template: string }) {
  await io();
  return <>{template.replace("{year}", String(new Date().getFullYear()))}</>;
}

export function SiteFooter({ lang, dict }: { lang: Locale; dict: Dictionary }) {

  const quickLinks = [
    { href: `/${lang}`, label: dict.nav.home },
    { href: `/${lang}/about`, label: dict.nav.about },
    { href: `/${lang}/news`, label: dict.nav.news },
    { href: `/${lang}/contact`, label: dict.nav.contact },
    { href: `/${lang}/track`, label: dict.nav.trackApplication },
    { href: `/${lang}/apply`, label: dict.nav.applyNow },
  ];

  const portalLinks = [
    { href: `/${lang}/admin`, label: dict.nav.dashboard },
    { href: `/${lang}/admin/applications`, label: dict.nav.applications },
    { href: `/${lang}/admin/students`, label: dict.nav.students },
    { href: `/${lang}/announcements`, label: dict.nav.announcements },
    { href: `/${lang}/admin/audit-logs`, label: dict.nav.auditLog },
  ];

  return (
    <footer className="bg-teal-950 text-teal-50">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {/* Brand */}
        <div>
          <Link href={`/${lang}`} className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-stone-950">
              <Icon name="cap" className="h-6 w-6" />
            </span>
            <span className="leading-tight">
              <span className="block font-extrabold tracking-tight text-white">{dict.site.name}</span>
              <span className="text-xs font-semibold text-amber-300">{dict.site.tagline}</span>
            </span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-teal-100/80">{dict.footer.description}</p>
          <div className="mt-5 flex gap-2">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noreferrer"
                aria-label={social.name}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-teal-50 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-500 hover:text-stone-950"
              >
                <Icon name={social.icon} className="h-5 w-5" />
              </a>
            ))}
          </div>
        </div>

        {/* Quick links */}
        <nav aria-label={dict.footer.quickLinksTitle}>
          <h2 className="font-bold text-white">{dict.footer.quickLinksTitle}</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-teal-100/85 transition-colors hover:text-amber-300">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Stages */}
        <nav aria-label={dict.footer.stagesTitle}>
          <h2 className="font-bold text-white">{dict.footer.stagesTitle}</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {dict.stages.items.map((stage) => (
              <li key={stage.id}>
                <Link
                  href={`/${lang}/stages#${stage.id}`}
                  className="text-teal-100/85 transition-colors hover:text-amber-300"
                >
                  {stage.name} · {stage.grades}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 font-bold text-white">{dict.footer.portalTitle}</h2>
          <ul className="mt-3 space-y-2.5 text-sm">
            {portalLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-teal-100/85 transition-colors hover:text-amber-300">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Contact */}
        <div>
          <h2 className="font-bold text-white">{dict.footer.contactTitle}</h2>
          <ul className="mt-4 space-y-3 text-sm text-teal-100/85">
            <li className="flex items-start gap-2.5">
              <Icon name="mapPin" className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <span>{dict.site.address}</span>
            </li>
            <li>
              <a href={SCHOOL_PHONE_HREF} className="flex items-center gap-2.5 transition-colors hover:text-amber-300">
                <Icon name="phone" className="h-5 w-5 shrink-0 text-amber-400" />
                <span dir="ltr">{SCHOOL_PHONE_DISPLAY}</span>
              </a>
            </li>
            <li>
              <a href={`mailto:${SCHOOL_EMAIL}`} className="flex items-center gap-2.5 transition-colors hover:text-amber-300">
                <Icon name="mail" className="h-5 w-5 shrink-0 text-amber-400" />
                <span dir="ltr">{SCHOOL_EMAIL}</span>
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="clock" className="h-5 w-5 shrink-0 text-amber-400" />
              <span>{dict.site.hoursShort}</span>
            </li>
          </ul>
          <Link
            href={`/${lang}/apply`}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 font-bold text-stone-950 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400"
          >
            {dict.nav.applyNow}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-teal-100/70 sm:px-6">
          <p>
            <Suspense fallback={<>{dict.footer.rights.replace("{year}", "")}</>}>
              <CopyrightLine template={dict.footer.rights} />
            </Suspense>
          </p>
          <p className="font-semibold text-amber-300">{dict.footer.admissionsOpen}</p>
        </div>
      </div>
    </footer>
  );
}
