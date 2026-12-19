import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { DeleteEntityButton, YearForm } from "@/components/admin/ManagementForms";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";
import { deleteYear } from "./actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function YearsSection({ lang, dict, searchParams }: { lang: Locale; dict: Dictionary; searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (!hasPermission(user, "years:manage")) {
    return <ForbiddenPanel title={dict.admin.forbidden.title} body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user?.role ?? "GUARDIAN"])} />;
  }

  const query = await searchParams;
  const editId = typeof query.edit === "string" ? query.edit : "";
  const y = dict.admin.years;

  let dbError = false;
  let years: Awaited<ReturnType<typeof prisma.academicYear.findMany>> = [];
  try {
    years = await prisma.academicYear.findMany({ orderBy: { name: "desc" } });
  } catch {
    dbError = true;
  }

  const editing = years.find((year) => year.id === editId);
  const th = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const td = "px-4 py-3.5 align-middle";

  return (
    <div>
      {dbError ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="font-extrabold text-amber-900 dark:text-amber-100">{dict.admin.dbUnavailableTitle}</h2>
          <p className="mt-1 text-amber-800 dark:text-amber-200">{dict.admin.dbUnavailableBody}</p>
        </div>
      ) : null}

      <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{editing ? y.editTitle : y.createTitle}</h2>
        <div className="mt-5">
          <YearForm
            lang={lang}
            dict={dict}
            initial={
              editing
                ? {
                    id: editing.id,
                    name: editing.name,
                    startsAt: editing.startsAt.toISOString().slice(0, 10),
                    endsAt: editing.endsAt.toISOString().slice(0, 10),
                    status: editing.status,
                    isCurrent: editing.isCurrent,
                  }
                : undefined
            }
          />
        </div>
      </section>

      {years.length === 0 && !dbError ? (
        <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{y.emptyTitle}</h2>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full min-w-[680px] border-collapse">
            <thead>
              <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                <th scope="col" className={th}>{y.nameLabel}</th>
                <th scope="col" className={th}>{y.startsLabel}</th>
                <th scope="col" className={th}>{y.endsLabel}</th>
                <th scope="col" className={th}>{y.statusLabel}</th>
                <th scope="col" className={th}></th>
              </tr>
            </thead>
            <tbody>
              {years.map((year) => (
                <tr key={year.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                  <td className={`${td} font-extrabold text-stone-900 dark:text-white`}>
                    <span dir="ltr">{year.name}</span>
                    {year.isCurrent ? (
                      <span className="ms-2 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-stone-950">
                        {y.currentBadge}
                      </span>
                    ) : null}
                  </td>
                  <td className={td}>{formatDate(year.startsAt, lang)}</td>
                  <td className={td}>{formatDate(year.endsAt, lang)}</td>
                  <td className={td}>{y.statusLabels[year.status]}</td>
                  <td className={td}>
                    <span className="flex flex-wrap items-start gap-1.5">
                      <Link href={`/${lang}/admin/years?edit=${year.id}`} className="inline-flex min-h-9 items-center rounded-full bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200">
                        {dict.admin.edit}
                      </Link>
                      <DeleteEntityButton dict={dict} id={year.id} action={deleteYear.bind(null, lang)} inUseError={y.inUseError} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default async function AdminYearsPage({ params, searchParams }: PageProps<"/[lang]/admin/years">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{dict.admin.years.title}</h1>
      <p className="mt-1 max-w-2xl text-stone-600 dark:text-stone-300">{dict.admin.years.subtitle}</p>
      <div className="mt-8">
        <Suspense fallback={<div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />}>
          <YearsSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
