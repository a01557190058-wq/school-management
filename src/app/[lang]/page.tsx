import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { HOME_STATS } from "@/lib/site";
import { ApplyButton, GhostButton } from "@/components/ui/Buttons";
import { CountUp } from "@/components/ui/CountUp";
import { Icon, type IconName } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { StageCard } from "@/components/public/StageCard";
import { NewsCard } from "@/components/public/NewsCard";
import { CtaBanner } from "@/components/public/CtaBanner";

const WHY_ICONS: IconName[] = ["users", "globe", "heart", "monitor", "trophy", "shield"];

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    title: dict.seo.home.title,
    description: dict.seo.home.description,
    dict,
  });
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { home } = dict;

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden bg-gradient-to-b from-teal-950 via-teal-900 to-teal-800 text-white">
        <div className="bg-dot-pattern absolute inset-0 opacity-60" aria-hidden="true" />
        <div
          className="animate-float-slow absolute -top-28 start-1/4 h-80 w-80 rounded-full bg-amber-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-36 end-8 h-96 w-96 rounded-full bg-teal-300/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-16 pb-24 sm:px-6 sm:pt-24 sm:pb-28">
          <div className="max-w-3xl">
            <p className="animate-fade-up inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-amber-300 ring-1 ring-white/20 backdrop-blur-sm">
              <Icon name="sparkles" className="h-4 w-4" />
              {home.badge}
            </p>
            <h1
              className="animate-fade-up mt-6 text-4xl leading-[1.15] font-extrabold tracking-tight text-balance sm:text-6xl sm:leading-[1.12]"
              style={{ animationDelay: "120ms" }}
            >
              {home.heroTitleLead}{" "}
              <span className="bg-gradient-to-l from-amber-300 to-amber-500 bg-clip-text text-transparent">
                {home.heroTitleAccent}
              </span>{" "}
              {home.heroTitleTail}
            </h1>
            <p
              className="animate-fade-up mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-teal-50/90 sm:text-xl"
              style={{ animationDelay: "240ms" }}
            >
              {home.heroSubtitle}
            </p>
            <div
              className="animate-fade-up mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "360ms" }}
            >
              <ApplyButton href={`/${lang}/apply`} className="px-8 text-lg">
                {dict.common.applyNow}
              </ApplyButton>
              <GhostButton href={`/${lang}/stages`} tone="light">
                {dict.common.exploreStages}
              </GhostButton>
            </div>
            <p
              className="animate-fade-up mt-5 text-sm font-medium text-teal-100/75"
              style={{ animationDelay: "460ms" }}
            >
              {home.heroNote}
            </p>
          </div>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-l from-amber-400 via-amber-300 to-teal-300"
          aria-hidden="true"
        />
      </section>

      {/* ---------------- Stats band (overlaps hero) ---------------- */}
      <section aria-label={home.whyTitle} className="relative z-10 mx-auto -mt-12 w-full max-w-6xl px-4 sm:px-6">
        <Reveal>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-teal-900/10 shadow-xl shadow-teal-950/10 ring-1 ring-stone-200 lg:grid-cols-4 dark:bg-stone-900 dark:ring-stone-800">
            {HOME_STATS.map((stat, i) => (
              <div key={home.stats[i]?.label} className="bg-white px-6 py-7 text-center dark:bg-stone-900">
                <dd className="text-3xl font-extrabold text-teal-800 sm:text-4xl dark:text-teal-200">
                  <CountUp value={stat.value} suffix={stat.suffix} locale={lang} />
                </dd>
                <dt className="mt-1 text-sm font-semibold text-stone-600 dark:text-stone-300">
                  {home.stats[i]?.label}
                </dt>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>

      {/* ---------------- Stages preview ---------------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading
          eyebrow={home.stagesEyebrow}
          title={home.stagesTitle}
          subtitle={home.stagesSubtitle}
        />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {dict.stages.items.map((stage, i) => (
            <StageCard key={stage.id} stage={stage} lang={lang} applyLabel={dict.common.applyNow} index={i} />
          ))}
        </div>
      </section>

      {/* ---------------- Why Al-Noor ---------------- */}
      <section className="bg-white py-20 sm:py-24 dark:bg-stone-900/60">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow={home.whyEyebrow} title={home.whyTitle} subtitle={home.whySubtitle} />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {home.whyItems.map((item, i) => (
              <Reveal key={item.title} delay={(i % 3) * 120}>
                <article className="group h-full rounded-3xl border border-stone-200 bg-[#faf9f6] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-lg hover:shadow-teal-900/5 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-teal-800">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700/10 text-teal-800 transition-all duration-300 group-hover:bg-teal-700 group-hover:text-white dark:bg-teal-400/10 dark:text-teal-200">
                    <Icon name={WHY_ICONS[i] ?? "sparkles"} className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-xl font-extrabold text-stone-900 dark:text-white">{item.title}</h3>
                  <p className="mt-2 leading-relaxed text-stone-600 dark:text-stone-300">{item.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Admissions steps ---------------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow={home.stepsEyebrow} title={home.stepsTitle} subtitle={home.stepsSubtitle} />
        <ol className="relative mt-14 grid gap-10 md:grid-cols-4 md:gap-6">
          <span
            className="absolute top-7 right-[12%] left-[12%] hidden h-0.5 bg-gradient-to-l from-amber-400 via-teal-300 to-teal-700 md:block rtl:scale-x-[-1]"
            aria-hidden="true"
          />
          {dict.apply.steps.map((step, i) => (
            <Reveal key={step.title} delay={i * 140} className="relative">
              <li className="flex flex-col items-center text-center">
                <span className="z-10 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-teal-700 to-teal-900 text-xl font-extrabold text-white shadow-lg shadow-teal-900/20 ring-4 ring-[#faf9f6] dark:ring-stone-950">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-extrabold text-stone-900 dark:text-white">{step.title}</h3>
                <p className="mt-2 max-w-xs leading-relaxed text-stone-600 dark:text-stone-300">{step.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>
        <Reveal className="mt-12 text-center">
          <ApplyButton href={`/${lang}/apply`}>{dict.common.applyNow}</ApplyButton>
        </Reveal>
      </section>

      {/* ---------------- News preview ---------------- */}
      <section className="bg-white py-20 sm:py-24 dark:bg-stone-900/60">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow={home.newsEyebrow} title={home.newsTitle} align="start" />
            <Reveal>
              <Link
                href={`/${lang}/news`}
                className="inline-flex items-center gap-1.5 font-bold text-teal-800 transition-colors hover:text-amber-600 dark:text-teal-200 dark:hover:text-amber-300"
              >
                {dict.common.viewAllNews}
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {dict.news.items.slice(0, 3).map((item, i) => (
              <Reveal key={item.title} delay={i * 120} className="h-full">
                <NewsCard item={item} lang={lang} index={i} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Testimonials ---------------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHeading eyebrow={home.testimonialsEyebrow} title={home.testimonialsTitle} />
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {home.testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 140}>
              <figure className="relative h-full overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-br from-white to-teal-50 p-8 shadow-sm dark:border-stone-800 dark:from-stone-900 dark:to-stone-900">
                <span className="absolute -top-2 start-6 text-[88px] leading-none font-extrabold text-amber-400/25 select-none" aria-hidden="true">
                  &ldquo;
                </span>
                <div className="relative flex gap-1 text-amber-500" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <svg key={s} viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                      <path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8L12 3Z" />
                    </svg>
                  ))}
                </div>
                <blockquote className="relative mt-4 text-lg leading-relaxed text-pretty text-stone-800 dark:text-stone-100">
                  {t.quote}
                </blockquote>
                <figcaption className="relative mt-6">
                  <span className="block font-extrabold text-stone-900 dark:text-white">{t.name}</span>
                  <span className="text-sm font-medium text-teal-700 dark:text-teal-300">{t.role}</span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <CtaBanner
        lang={lang}
        title={home.ctaBannerTitle}
        body={home.ctaBannerBody}
        applyLabel={dict.common.applyNow}
        contactLabel={dict.common.contactUs}
      />
    </>
  );
}
