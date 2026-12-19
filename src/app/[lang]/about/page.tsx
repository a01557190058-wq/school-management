import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { HOME_STATS } from "@/lib/site";
import { CountUp } from "@/components/ui/CountUp";
import { Icon, type IconName } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PageHero } from "@/components/public/PageHero";
import { CtaBanner } from "@/components/public/CtaBanner";

const VALUE_ICONS: IconName[] = ["heart", "sparkles", "trophy", "shield"];
const FACILITY_ICONS: IconName[] = ["flask", "library", "trophy", "palette", "monitor", "shield"];

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/about",
    title: dict.seo.about.title,
    description: dict.seo.about.description,
    dict,
  });
}

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { about } = dict;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={about.eyebrow}
        title={about.title}
        subtitle={about.subtitle}
        homeLabel={dict.nav.home}
      />

      {/* Story + stats panel */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
            {about.storyTitle}
          </h2>
          {about.storyParagraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 24)} className="mt-4 leading-loose text-pretty text-stone-700 dark:text-stone-200">
              {paragraph}
            </p>
          ))}
        </Reveal>
        <Reveal delay={160}>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-900 via-teal-800 to-teal-700 p-8 text-white shadow-2xl shadow-teal-900/20 sm:p-10">
            <div className="bg-dot-pattern absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="relative">
              <Icon name="cap" className="h-14 w-14 text-amber-300" />
              <dl className="mt-8 grid grid-cols-2 gap-6">
                {HOME_STATS.map((stat, i) => (
                  <div key={dict.home.stats[i]?.label}>
                    <dd className="text-3xl font-extrabold sm:text-4xl">
                      <CountUp value={stat.value} suffix={stat.suffix} locale={lang} />
                    </dd>
                    <dt className="mt-1 text-sm font-semibold text-teal-100/85">
                      {dict.home.stats[i]?.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Mission & vision */}
      <section className="bg-white py-20 sm:py-24 dark:bg-stone-900/60">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-2">
          {[
            { title: about.missionTitle, body: about.missionBody, icon: "sparkles" as IconName },
            { title: about.visionTitle, body: about.visionBody, icon: "globe" as IconName },
          ].map((card, i) => (
            <Reveal key={card.title} delay={i * 140}>
              <article className="h-full rounded-3xl border border-stone-200 bg-[#faf9f6] p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
                <span className="inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Icon name={card.icon} className="h-7 w-7" />
                </span>
                <h2 className="mt-5 text-2xl font-extrabold text-stone-900 dark:text-white">{card.title}</h2>
                <p className="mt-3 leading-relaxed text-stone-700 dark:text-stone-200">{card.body}</p>
              </article>
            </Reveal>
          ))}

          {/* Values */}
          <div className="lg:col-span-2">
            <SectionHeading eyebrow={about.valuesTitle} title={about.valuesTitle} />
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {about.values.map((value, i) => (
                <Reveal key={value.title} delay={i * 110}>
                  <article className="group h-full rounded-3xl border border-stone-200 bg-white p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-teal-700 text-white transition-transform duration-300 group-hover:scale-110">
                      <Icon name={VALUE_ICONS[i] ?? "heart"} className="h-6 w-6" />
                    </span>
                    <h3 className="mt-4 text-lg font-extrabold text-stone-900 dark:text-white">{value.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{value.body}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Principal quote */}
      <section className="mx-auto w-full max-w-4xl px-4 py-20 sm:px-6 sm:py-24">
        <Reveal>
          <figure className="relative rounded-[2rem] border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-8 text-center shadow-sm sm:p-12 dark:border-teal-900 dark:from-teal-950 dark:to-stone-900">
            <span className="absolute -top-4 start-8 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-2xl font-extrabold text-stone-950" aria-hidden="true">
              &ldquo;
            </span>
            <blockquote className="text-xl leading-loose text-pretty text-stone-800 sm:text-2xl dark:text-stone-100">
              {about.principalQuote}
            </blockquote>
            <figcaption className="mt-6">
              <span className="block text-lg font-extrabold text-teal-900 dark:text-teal-100">
                {about.principalName}
              </span>
              <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                {about.principalRole}
              </span>
            </figcaption>
          </figure>
        </Reveal>
      </section>

      {/* Timeline */}
      <section className="bg-white py-20 sm:py-24 dark:bg-stone-900/60">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow={about.timelineTitle} title={about.timelineTitle} />
          <ol className="relative mx-auto mt-14 max-w-2xl space-y-10 border-s-2 border-teal-100 ps-8 dark:border-teal-900">
            {about.timeline.map((entry, i) => (
              <Reveal key={entry.year} delay={i * 100}>
                <li className="relative">
                  <span
                    className="absolute top-1.5 -start-[41px] flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 ring-4 ring-white dark:ring-stone-900"
                    aria-hidden="true"
                  />
                  <span className="inline-block rounded-full bg-teal-700 px-3 py-0.5 text-sm font-extrabold text-white">
                    {entry.year}
                  </span>
                  <h3 className="mt-2 text-xl font-extrabold text-stone-900 dark:text-white">{entry.title}</h3>
                  <p className="mt-1 leading-relaxed text-stone-600 dark:text-stone-300">{entry.body}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Facilities */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow={about.facilitiesTitle} title={about.facilitiesTitle} />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {about.facilities.map((facility, i) => (
            <Reveal key={facility.title} delay={(i % 3) * 120}>
              <article className="group flex h-full gap-4 rounded-3xl border border-stone-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-700/10 text-teal-800 transition-all duration-300 group-hover:bg-teal-700 group-hover:text-white dark:bg-teal-400/10 dark:text-teal-200">
                  <Icon name={FACILITY_ICONS[i] ?? "sparkles"} className="h-6 w-6" />
                </span>
                <span>
                  <h3 className="font-extrabold text-stone-900 dark:text-white">{facility.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{facility.body}</p>
                </span>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <CtaBanner
        lang={lang}
        title={dict.home.ctaBannerTitle}
        body={dict.home.ctaBannerBody}
        applyLabel={dict.common.applyNow}
        contactLabel={dict.common.contactUs}
      />
    </>
  );
}
