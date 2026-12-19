import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY, SCHOOL_PHONE_HREF } from "@/lib/site";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";
import { TrackForm } from "@/components/public/TrackForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/track">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/track",
    title: dict.track.title,
    description: dict.track.subtitle,
    dict,
  });
}

export default async function TrackPage({ params }: PageProps<"/[lang]/track">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { track } = dict;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={track.eyebrow}
        title={track.title}
        subtitle={track.subtitle}
        homeLabel={dict.nav.home}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-5">
        <Reveal className="lg:col-span-3">
          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="flex items-center gap-2.5 text-2xl font-extrabold text-stone-900 sm:text-3xl dark:text-white">
              <Icon name="search" className="h-8 w-8 text-teal-700 dark:text-teal-300" />
              {track.formTitle}
            </h2>
            <div className="mt-8">
              <TrackForm lang={lang} dict={dict} />
            </div>
          </section>
        </Reveal>

        <div className="space-y-6 lg:col-span-2">
          <Reveal delay={120}>
            <section className="rounded-[2rem] border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
                <Icon name="sparkles" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
                {track.tipsTitle}
              </h2>
              <ul className="mt-4 space-y-3">
                {track.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5 leading-relaxed text-stone-700 dark:text-stone-200">
                    <span className="mt-0.5 shrink-0 text-teal-600 dark:text-teal-400">
                      <Icon name="check" className="h-5 w-5" />
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>

          <Reveal delay={200}>
            <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-900 to-teal-700 p-6 text-white sm:p-8">
              <div className="bg-dot-pattern absolute inset-0 opacity-50" aria-hidden="true" />
              <div className="relative">
                <h2 className="text-xl font-extrabold">{dict.apply.helpTitle}</h2>
                <p className="mt-2 leading-relaxed text-teal-50/90">{dict.apply.helpBody}</p>
                <a
                  href={SCHOOL_PHONE_HREF}
                  className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-6 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400"
                >
                  <Icon name="phone" className="h-5 w-5" />
                  <span dir="ltr">{SCHOOL_PHONE_DISPLAY}</span>
                </a>
                <p className="mt-3 text-sm text-teal-100/85" dir="ltr">
                  {SCHOOL_EMAIL}
                </p>
              </div>
            </section>
          </Reveal>
        </div>
      </div>
    </>
  );
}
