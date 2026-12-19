import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";
import { NewsCard } from "@/components/public/NewsCard";
import { CtaBanner } from "@/components/public/CtaBanner";

export async function generateMetadata({ params }: PageProps<"/[lang]/news">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/news",
    title: dict.seo.news.title,
    description: dict.seo.news.description,
    dict,
  });
}

export default async function NewsPage({ params }: PageProps<"/[lang]/news">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { news } = dict;

  const [featured, ...rest] = news.items;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={news.eyebrow}
        title={news.title}
        subtitle={news.subtitle}
        homeLabel={dict.nav.home}
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        {featured ? (
          <Reveal>
            <article className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 text-white shadow-2xl shadow-teal-950/20">
              <div className="bg-dot-pattern absolute inset-0 opacity-60" aria-hidden="true" />
              <div
                className="animate-float-slow absolute -top-20 end-16 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative max-w-3xl p-8 sm:p-12">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-amber-500 px-3 py-1 text-sm font-extrabold text-stone-950">
                    {news.featuredLabel}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold">
                    {featured.category}
                  </span>
                  <time dateTime={featured.date} className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-100/85">
                    <Icon name="calendar" className="h-4 w-4" />
                    {formatDate(featured.date, lang)}
                  </time>
                </div>
                <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
                  {featured.title}
                </h2>
                <p className="mt-4 text-lg leading-relaxed text-pretty text-teal-50/90">
                  {featured.excerpt}
                </p>
              </div>
            </article>
          </Reveal>
        ) : null}

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((item, i) => (
            <Reveal key={item.title} delay={(i % 3) * 120} className="h-full">
              <NewsCard item={item} lang={lang} index={i + 1} />
            </Reveal>
          ))}
        </div>
      </div>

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
