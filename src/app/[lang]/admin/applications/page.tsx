import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const ALL_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ACCEPTED",
  "REJECTED",
  "WAITLISTED",
  "ENROLLED",
  "WITHDRAWN",
] as const;

const STATUS_BADGE: Record<string, string> = {
  DRAFT: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  SUBMITTED: "bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200",
  UNDER_REVIEW: "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200",
  ACCEPTED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200",
  REJECTED: "bg-red-100 text-red-900 dark:bg-red-950/50 dark:text-red-200",
  WAITLISTED: "bg-violet-100 text-violet-900 dark:bg-violet-950/50 dark:text-violet-200",
  ENROLLED: "bg-teal-700 text-white",
  WITHDRAWN: "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400",
};

async function ApplicationsSection({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: SearchParams;
}) {
  const inbox = dict.applications.inbox;
  const query = await searchParams;
  const str = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const q = str("q");
  const status = str("status");
  const page = Math.max(parseInt(str("page") || "1", 10) || 1, 1);
  const pageSize = 10;

  let dbError = false;
  let total = 0;
  let rows: Prisma.ApplicationGetPayload<{
    include: {
      desiredGrade: true;
      guardian: { select: { fullNameEn: true; fullNameAr: true } };
      resultingStudent: { select: { id: true; studentCode: true } };
    };
  }>[] = [];
  try {
    const where: Prisma.ApplicationWhereInput = {};
    if (status && (ALL_STATUSES as readonly string[]).includes(status)) {
      where.status = status as (typeof ALL_STATUSES)[number];
    }
    if (q) {
      where.OR = [
        { applicationNumber: { contains: q, mode: "insensitive" } },
        { applicantFullNameEn: { contains: q, mode: "insensitive" } },
        { applicantFullNameAr: { contains: q, mode: "insensitive" } },
      ];
    }
    [total, rows] = await Promise.all([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        orderBy: { submittedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          desiredGrade: true,
          guardian: { select: { fullNameEn: true, fullNameAr: true } },
          resultingStudent: { select: { id: true, studentCode: true } },
        },
      }),
    ]);
  } catch {
    dbError = true;
  }

  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const paginationParams: Record<string, string> = {};
  if (q) paginationParams.q = q;
  if (status) paginationParams.status = status;

  const selectClass =
    "mt-1.5 min-h-11 w-full rounded-2xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
  const thClass = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const tdClass = "px-4 py-3.5 align-middle";

  return (
    <div>
      {dbError ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{inbox.dbUnavailableTitle}</h2>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{inbox.dbUnavailableBody}</p>
        </div>
      ) : null}

      <form method="get" action={`/${lang}/admin/applications`} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="xl:col-span-2">
            <label htmlFor="app-q" className="text-sm font-bold text-stone-700 dark:text-stone-200">{inbox.searchLabel}</label>
            <input id="app-q" name="q" type="search" defaultValue={q} placeholder={inbox.searchPlaceholder} className={selectClass} />
          </div>
          <div>
            <label htmlFor="app-status" className="text-sm font-bold text-stone-700 dark:text-stone-200">{inbox.statusLabel}</label>
            <select id="app-status" name="status" defaultValue={status} className={selectClass}>
              <option value="">{inbox.allStatuses}</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{inbox.statusLabels[s]}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 font-bold text-white shadow-md shadow-teal-900/20 transition-colors hover:bg-teal-600"
            >
              <Icon name="search" className="h-4 w-4" />
              {inbox.applyFilters}
            </button>
            <Link
              href={`/${lang}/admin/applications`}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-stone-300 px-4 py-2 font-bold text-stone-700 transition-colors hover:border-teal-700 dark:border-stone-600 dark:text-stone-200"
            >
              {inbox.clearFilters}
            </Link>
          </div>
        </div>
      </form>

      {!dbError ? (
        <>
          <p className="mt-6 font-bold text-stone-700 dark:text-stone-200">
            {inbox.resultsCount.replace("{count}", String(total))}
          </p>

          {rows.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{inbox.emptyTitle}</h2>
              <p className="mt-2 text-stone-600 dark:text-stone-300">{inbox.emptyBody}</p>
            </div>
          ) : (
            <>
              <div className="mt-4 hidden overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm md:block dark:border-stone-800 dark:bg-stone-900">
                <table className="w-full min-w-[860px] border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                      <th scope="col" className={thClass}>{inbox.numberColumn}</th>
                      <th scope="col" className={thClass}>{inbox.applicantColumn}</th>
                      <th scope="col" className={thClass}>{inbox.gradeColumn}</th>
                      <th scope="col" className={thClass}>{inbox.guardianColumn}</th>
                      <th scope="col" className={thClass}>{inbox.submittedColumn}</th>
                      <th scope="col" className={thClass}>{inbox.statusColumn}</th>
                      <th scope="col" className={thClass}>{inbox.actionsColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((app) => (
                      <tr key={app.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                        <td className={tdClass}>
                          <span dir="ltr" className="font-mono font-bold text-teal-800 dark:text-teal-200">{app.applicationNumber}</span>
                        </td>
                        <td className={tdClass}>
                          <Link href={`/${lang}/admin/applications/${app.id}`} className="font-extrabold text-stone-900 hover:text-teal-800 dark:text-white dark:hover:text-teal-200">
                            {lang === "ar" ? app.applicantFullNameAr : app.applicantFullNameEn}
                          </Link>
                          <span className="block text-sm text-stone-500 dark:text-stone-400">
                            {lang === "ar" ? app.applicantFullNameEn : app.applicantFullNameAr}
                          </span>
                        </td>
                        <td className={tdClass}>
                          <span className="font-bold text-stone-800 dark:text-stone-100">
                            {lang === "ar" ? app.desiredGrade.nameAr : app.desiredGrade.nameEn}
                          </span>
                        </td>
                        <td className={tdClass}>
                          {app.guardian ? (
                            <span className="font-bold text-stone-800 dark:text-stone-100">
                              {lang === "ar" ? app.guardian.fullNameAr : app.guardian.fullNameEn}
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                        <td className={tdClass}>{formatDate(app.submittedAt, lang)}</td>
                        <td className={tdClass}>
                          <span className={cn("inline-block rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[app.status])}>
                            {inbox.statusLabels[app.status]}
                          </span>
                          {app.resultingStudent ? (
                            <span className="mt-1 block font-mono text-xs font-bold text-teal-700 dark:text-teal-300" dir="ltr">
                              {app.resultingStudent.studentCode}
                            </span>
                          ) : null}
                        </td>
                        <td className={tdClass}>
                          <span className="flex flex-wrap gap-1.5">
                            <Link
                              href={`/${lang}/admin/applications/${app.id}`}
                              className="inline-flex min-h-9 items-center rounded-full bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-800 hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-200"
                            >
                              {inbox.view}
                            </Link>
                            {app.status === "ACCEPTED" && !app.resultingStudent ? (
                              <Link
                                href={`/${lang}/admin/applications/${app.id}#convert`}
                                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-sm font-extrabold text-stone-950 hover:bg-amber-400"
                              >
                                <Icon name="cap" className="h-4 w-4" />
                                {inbox.convert}
                              </Link>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-4 space-y-4 md:hidden">
                {rows.map((app) => (
                  <li key={app.id} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link href={`/${lang}/admin/applications/${app.id}`} className="text-lg font-extrabold text-stone-900 dark:text-white">
                          {lang === "ar" ? app.applicantFullNameAr : app.applicantFullNameEn}
                        </Link>
                        <p dir="ltr" className="font-mono text-sm font-bold text-teal-800 dark:text-teal-200">{app.applicationNumber}</p>
                        <p className="text-sm text-stone-500 dark:text-stone-400">
                          {lang === "ar" ? app.desiredGrade.nameAr : app.desiredGrade.nameEn} · {formatDate(app.submittedAt, lang)}
                        </p>
                      </div>
                      <span className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[app.status])}>
                        {inbox.statusLabels[app.status]}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <Link
                        href={`/${lang}/admin/applications/${app.id}`}
                        className="inline-flex min-h-9 items-center rounded-full bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-800 dark:bg-teal-900/30 dark:text-teal-200"
                      >
                        {inbox.view}
                      </Link>
                      {app.status === "ACCEPTED" && !app.resultingStudent ? (
                        <Link
                          href={`/${lang}/admin/applications/${app.id}#convert`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-sm font-extrabold text-stone-950"
                        >
                          <Icon name="cap" className="h-4 w-4" />
                          {inbox.convert}
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>

              <Pagination
                basePath={`/${lang}/admin/applications`}
                params={paginationParams}
                page={page}
                totalPages={totalPages}
                previousLabel={inbox.previous}
                nextLabel={inbox.next}
                pageLabel={inbox.pageOf.replace("{page}", String(page)).replace("{total}", String(totalPages))}
              />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export default async function ApplicationsPage({ params, searchParams }: PageProps<"/[lang]/admin/applications">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
        {dict.applications.title}
      </h1>
      <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">{dict.applications.inbox.subtitle}</p>
      <div className="mt-8">
        <Suspense
          fallback={
            <div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />
          }
        >
          <ApplicationsSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
