import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { phonesMatch } from "@/lib/phone";
import { formatDate } from "@/lib/utils";
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY } from "@/lib/site";
import { ApplyButton, GhostButton } from "@/components/ui/Buttons";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/apply/confirmation">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  // Confirmation is a private, query-driven page — keep it out of indexes.
  return {
    ...buildPageMetadata({
      lang,
      subPath: "/apply/confirmation",
      title: dict.confirmation.title,
      description: dict.confirmation.subtitle,
      dict,
    }),
    robots: { index: false, follow: false },
  };
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function ConfirmationDetails({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: SearchParams;
}) {
  const { confirmation } = dict;
  const query = await searchParams;
  const number = typeof query.number === "string" ? query.number.trim().toUpperCase() : "";
  const phone = typeof query.phone === "string" ? query.phone : "";

  let application: {
    applicationNumber: string;
    studentName: string;
    gradeName: string;
    yearName: string;
    submittedAt: Date;
    documentsCount: number;
    guardianEmail: string | null;
  } | null = null;

  if (number && phone) {
    try {
      const found = await prisma.application.findUnique({
        where: { applicationNumber: number },
        include: {
          guardian: { select: { phone: true, email: true } },
          desiredGrade: { select: { nameEn: true, nameAr: true } },
          academicYear: { select: { name: true } },
          _count: { select: { documents: true } },
        },
      });
      if (found?.guardian && phonesMatch(found.guardian.phone, phone)) {
        application = {
          applicationNumber: found.applicationNumber,
          studentName: lang === "ar" ? found.applicantFullNameAr : found.applicantFullNameEn,
          gradeName: lang === "ar" ? found.desiredGrade.nameAr : found.desiredGrade.nameEn,
          yearName: found.academicYear.name,
          submittedAt: found.submittedAt,
          documentsCount: found._count.documents,
          guardianEmail: found.guardian.email,
        };
      }
    } catch {
      application = null;
    }
  }

  if (!application) {
    return (
      <Reveal>
        <div className="rounded-[2rem] border border-amber-200 bg-amber-50 p-8 text-center sm:p-12 dark:border-amber-900 dark:bg-amber-950/30">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-stone-950">
            <Icon name="shield" className="h-8 w-8" />
          </span>
          <h2 className="mt-5 text-2xl font-extrabold text-stone-900 dark:text-white">{confirmation.invalidTitle}</h2>
          <p className="mx-auto mt-2 max-w-md leading-relaxed text-stone-700 dark:text-stone-200">
            {confirmation.invalidBody}
          </p>
          <p className="mt-4 font-bold text-stone-800 dark:text-stone-100">
            <span dir="ltr">{SCHOOL_PHONE_DISPLAY}</span> · <span dir="ltr">{SCHOOL_EMAIL}</span>
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ApplyButton href={`/${lang}/track`}>{confirmation.trackCta}</ApplyButton>
            <GhostButton href={`/${lang}`} tone="dark">
              {dict.common.backHome}
            </GhostButton>
          </div>
        </div>
      </Reveal>
    );
  }

  const rows = [
    { label: confirmation.numberLabel, value: application.applicationNumber, ltr: true, mono: true },
    { label: confirmation.studentLabel, value: application.studentName },
    { label: confirmation.gradeLabel, value: application.gradeName },
    { label: confirmation.yearLabel, value: application.yearName, ltr: true },
    { label: confirmation.statusLabel, value: confirmation.statusValue },
    { label: confirmation.submittedLabel, value: formatDate(application.submittedAt, lang) },
    {
      label: confirmation.documentsLabel,
      value: confirmation.documentsCount.replace("{count}", String(application.documentsCount)),
    },
  ];

  return (
    <Reveal>
      <div className="overflow-hidden rounded-[2rem] border border-teal-200 bg-white shadow-sm dark:border-teal-900 dark:bg-stone-900">
        <div className="bg-gradient-to-br from-teal-900 to-teal-700 p-8 text-center text-white sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-500 text-stone-950 shadow-lg shadow-amber-500/30">
            <Icon name="check" className="h-9 w-9" />
          </span>
          <h2 className="mt-4 text-3xl font-extrabold">{confirmation.title}</h2>
          <p className="mx-auto mt-2 max-w-xl leading-relaxed text-teal-50/90">{confirmation.subtitle}</p>
        </div>

        <dl className="grid gap-x-8 gap-y-5 p-8 sm:grid-cols-2 sm:p-10">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{row.label}</dt>
              <dd
                dir={row.ltr ? "ltr" : undefined}
                className={`mt-0.5 text-lg font-extrabold text-stone-900 dark:text-white ${row.mono ? "font-mono tracking-wide" : ""}`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-stone-100 px-8 py-5 sm:px-10 dark:border-stone-800">
          <p className="flex items-start gap-2.5 leading-relaxed text-stone-700 dark:text-stone-200">
            <Icon name="mail" className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
            <span>
              {application.guardianEmail
                ? confirmation.emailSentNote.replace("{email}", application.guardianEmail)
                : confirmation.emailNotProvidedNote}
            </span>
          </p>
        </div>

        <div className="border-t border-stone-100 bg-[#faf9f6] px-8 py-6 sm:px-10 dark:border-stone-800 dark:bg-stone-900/60">
          <h3 className="font-extrabold text-stone-900 dark:text-white">{confirmation.nextStepsTitle}</h3>
          <ol className="mt-3 list-decimal space-y-1.5 ps-6 leading-relaxed text-stone-700 dark:text-stone-200">
            {confirmation.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <ApplyButton href={`/${lang}/track`}>
              {confirmation.trackCta}
            </ApplyButton>
            <GhostButton href={`/${lang}/apply`} tone="dark">
              {confirmation.applyAgain}
            </GhostButton>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export default async function ConfirmationPage({
  params,
  searchParams,
}: PageProps<"/[lang]/apply/confirmation">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { confirmation } = dict;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={confirmation.eyebrow}
        title={confirmation.title}
        subtitle={confirmation.subtitle}
        homeLabel={dict.nav.home}
      />
      <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
        <Suspense
          fallback={
            <div aria-hidden="true" className="min-h-96 animate-pulse rounded-[2rem] bg-stone-200/60 dark:bg-stone-800" />
          }
        >
          <ConfirmationDetails lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
        <p className="mt-8 text-center">
          <Link href={`/${lang}`} className="font-bold text-teal-800 underline-offset-4 hover:underline dark:text-teal-200">
            {dict.common.backHome}
          </Link>
        </p>
      </div>
    </>
  );
}
