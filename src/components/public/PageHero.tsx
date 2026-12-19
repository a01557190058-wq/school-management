import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";

/** Hero banner for the inner public pages (About / Stages / News / Contact / Apply). */
export function PageHero({
  lang,
  eyebrow,
  title,
  subtitle,
  homeLabel,
}: {
  lang: Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  homeLabel: string;
}) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-teal-950 via-teal-900 to-teal-800 text-white">
      <div className="bg-dot-pattern absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="animate-float-slow absolute -top-24 start-1/4 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-32 end-0 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto w-full max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-20">
        <Reveal>
          <nav aria-label="Breadcrumb" className="text-sm text-teal-100/80">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href={`/${lang}`} className="transition-colors hover:text-white">
                  {homeLabel}
                </Link>
              </li>
              <li aria-hidden="true" className="rtl:rotate-180">
                <Icon name="arrow" className="h-3.5 w-3.5" />
              </li>
              <li aria-current="page" className="font-semibold text-white">
                {eyebrow}
              </li>
            </ol>
          </nav>
          <p className="mt-6 inline-block rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold tracking-wide text-amber-300 uppercase">
            {eyebrow}
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-teal-50/90 text-pretty">
            {subtitle}
          </p>
        </Reveal>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-l from-amber-400 via-amber-300 to-teal-300" aria-hidden="true" />
    </section>
  );
}
