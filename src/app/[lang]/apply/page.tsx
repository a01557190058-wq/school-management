import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { SCHOOL_PHONE_DISPLAY, SCHOOL_PHONE_HREF } from "@/lib/site";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";
import { ApplicationWizard } from "@/components/public/ApplicationWizard";

const STAGE_DEFAULT_GRADE: Record<string, number> = {
  elementary: 1,
  middle: 7,
  secondary: 10,
};

export async function generateMetadata({ params }: PageProps<"/[lang]/apply">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/apply",
    title: dict.seo.apply.title,
    description: dict.seo.apply.description,
    dict,
  });
}

/**
 * Reads ?stage= inside its own Suspense boundary so the rest of the page
 * stays prerenderable under Cache Components.
 */
async function ApplyFormSection({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  const stageParam = typeof query.stage === "string" ? query.stage : undefined;
  const defaultGradeLevel = stageParam ? STAGE_DEFAULT_GRADE[stageParam] : undefined;

  let admissionsOpen = true;
  try {
    const setting = await prisma.schoolSetting.findUnique({
      where: { singletonKey: "default" },
      select: { admissionsOpen: true },
    });
    if (setting) admissionsOpen = setting.admissionsOpen;
  } catch {
    admissionsOpen = true;
  }

  return (
    <Reveal className="lg:col-span-3">
      <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-2xl font-extrabold text-stone-900 sm:text-3xl dark:text-white">
          {dict.apply.formTitle}
        </h2>
        <p className="mt-2 text-stone-600 dark:text-stone-300">{dict.apply.formSubtitle}</p>
        {!admissionsOpen ? (
          <div role="alert" className="mt-6 rounded-2xl bg-amber-50 px-5 py-4 dark:bg-amber-950/40">
            <h3 className="font-extrabold text-amber-900 dark:text-amber-100">{dict.apply.closedTitle}</h3>
            <p className="mt-1 text-amber-800 dark:text-amber-200">{dict.apply.closedBody}</p>
          </div>
        ) : (
          <div className="mt-8">
            <ApplicationWizard lang={lang} dict={dict} defaultGradeLevel={defaultGradeLevel} />
          </div>
        )}
      </section>
    </Reveal>
  );
}

export default async function ApplyPage({ params, searchParams }: PageProps<"/[lang]/apply">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { apply } = dict;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={apply.eyebrow}
        title={apply.title}
        subtitle={apply.subtitle}
        homeLabel={dict.nav.home}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-5">
        {/* Form (reads ?stage= inside Suspense) */}
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="min-h-96 animate-pulse rounded-[2rem] border border-stone-200 bg-white lg:col-span-3 dark:border-stone-800 dark:bg-stone-900"
            />
          }
        >
          <ApplyFormSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>

        {/* Sidebar: steps, documents, help */}
        <div className="space-y-6 lg:col-span-2">
          <Reveal delay={120}>
            <section className="rounded-[2rem] border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{dict.home.stepsTitle}</h2>
              <ol className="mt-5 space-y-5">
                {apply.steps.map((step, i) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-700 to-teal-900 font-extrabold text-white">
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-extrabold text-stone-900 dark:text-white">{step.title}</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                        {step.body}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </Reveal>

          <Reveal delay={200}>
            <section className="rounded-[2rem] border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
                <Icon name="book" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
                {apply.documentsTitle}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {apply.documents.map((doc) => (
                  <li key={doc} className="flex items-start gap-2.5 text-stone-700 dark:text-stone-200">
                    <span className="mt-0.5 shrink-0 text-teal-600 dark:text-teal-400">
                      <Icon name="check" className="h-5 w-5" />
                    </span>
                    {doc}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {apply.deadlineNote}
              </p>
            </section>
          </Reveal>

          <Reveal delay={280}>
            <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-900 to-teal-700 p-6 text-white sm:p-8">
              <div className="bg-dot-pattern absolute inset-0 opacity-50" aria-hidden="true" />
              <div className="relative">
                <h2 className="text-xl font-extrabold">{apply.helpTitle}</h2>
                <p className="mt-2 leading-relaxed text-teal-50/90">{apply.helpBody}</p>
                <a
                  href={SCHOOL_PHONE_HREF}
                  className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-6 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400"
                >
                  <Icon name="phone" className="h-5 w-5" />
                  <span dir="ltr">{SCHOOL_PHONE_DISPLAY}</span>
                </a>
                <div className="mt-4">
                  <Link href={`/${lang}/contact`} className="font-bold text-amber-300 underline-offset-4 transition-colors hover:text-amber-200 hover:underline">
                    {dict.common.contactUs}
                  </Link>
                </div>
              </div>
            </section>
          </Reveal>
        </div>
      </div>
    </>
  );
}
