import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getGradesForFilter, getStudentFormOptions, getStudentList } from "@/lib/students";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { STUDENT_STATUSES } from "@/lib/validation/student";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { StudentRowActions } from "@/components/students/StudentActions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200",
  SUSPENDED: "bg-red-100 text-red-900 dark:bg-red-950/50 dark:text-red-200",
  ON_LEAVE: "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200",
  GRADUATED: "bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200",
  WITHDRAWN: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
};

async function StudentListSection({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: SearchParams;
}) {
  const m = dict.students.module;
  const query = await searchParams;
  const str = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const q = str("q");
  const status = str("status");
  const classId = str("classId");
  const gradeId = str("gradeId");
  const trash = str("trash") === "1";
  const page = Math.max(parseInt(str("page") || "1", 10) || 1, 1);

  const canDelete = hasPermission(await getCurrentUser(), "students:delete");

  let dbError = false;
  let data: Awaited<ReturnType<typeof getStudentList>> | null = null;
  let classes: Awaited<ReturnType<typeof getStudentFormOptions>>["classes"] = [];
  let grades: Awaited<ReturnType<typeof getGradesForFilter>> = [];
  try {
    [data, { classes }, grades] = await Promise.all([
      getStudentList({ q, status, classId, gradeId, trash, page, pageSize: 10 }),
      getStudentFormOptions(),
      getGradesForFilter(),
    ]);
  } catch {
    dbError = true;
  }

  const exportParams = new URLSearchParams({ lang, format: "csv" });
  if (q) exportParams.set("q", q);
  if (status) exportParams.set("status", status);
  if (classId) exportParams.set("classId", classId);
  if (gradeId) exportParams.set("gradeId", gradeId);
  const exportCsv = `/api/students/export?${exportParams.toString()}`;
  const exportParamsXlsx = new URLSearchParams(exportParams);
  exportParamsXlsx.set("format", "xlsx");
  const exportExcel = `/api/students/export?${exportParamsXlsx.toString()}`;

  const paginationParams: Record<string, string> = {};
  if (q) paginationParams.q = q;
  if (status) paginationParams.status = status;
  if (classId) paginationParams.classId = classId;
  if (gradeId) paginationParams.gradeId = gradeId;
  if (trash) paginationParams.trash = "1";

  const selectClass =
    "min-h-11 w-full rounded-2xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
  const thClass = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const tdClass = "px-4 py-3.5 align-middle";

  return (
    <div>
      {dbError || !data ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{m.dbUnavailableTitle}</h2>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{m.dbUnavailableBody}</p>
        </div>
      ) : null}

      <form method="get" action={`/${lang}/admin/students`} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div className="xl:col-span-2">
            <label htmlFor="filter-q" className="text-sm font-bold text-stone-700 dark:text-stone-200">{m.searchLabel}</label>
            <input
              id="filter-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={m.searchPlaceholder}
              className={cn(selectClass, "mt-1.5")}
            />
          </div>
          <div>
            <label htmlFor="filter-status" className="text-sm font-bold text-stone-700 dark:text-stone-200">{m.statusLabel}</label>
            <select id="filter-status" name="status" defaultValue={status} className={cn(selectClass, "mt-1.5")}>
              <option value="">{m.allStatuses}</option>
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s}>{m.statusLabels[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-grade" className="text-sm font-bold text-stone-700 dark:text-stone-200">{m.gradeLabel}</label>
            <select id="filter-grade" name="gradeId" defaultValue={gradeId} className={cn(selectClass, "mt-1.5")}>
              <option value="">{m.allGrades}</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>{lang === "ar" ? g.nameAr : g.nameEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-class" className="text-sm font-bold text-stone-700 dark:text-stone-200">{m.classLabel}</label>
            <select id="filter-class" name="classId" defaultValue={classId} className={cn(selectClass, "mt-1.5")}>
              <option value="">{m.allClasses}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === "ar" ? c.gradeNameAr : c.gradeNameEn} · {c.name} · {c.yearName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 font-bold text-stone-700 dark:text-stone-200">
            <input type="checkbox" name="trash" value="1" defaultChecked={trash} className="h-5 w-5 accent-teal-700" />
            {m.showDeleted}
          </label>
          <button
            type="submit"
            className="ms-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-6 py-2.5 font-bold text-white shadow-md shadow-teal-900/20 transition-colors hover:bg-teal-600"
          >
            <Icon name="search" className="h-4 w-4" />
            {m.applyFilters}
          </button>
          <Link
            href={`/${lang}/admin/students`}
            className="inline-flex min-h-11 items-center rounded-full border-2 border-stone-300 px-5 py-2 font-bold text-stone-700 transition-colors hover:border-teal-700 dark:border-stone-600 dark:text-stone-200"
          >
            {m.clearFilters}
          </Link>
        </div>
      </form>

      {data ? (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="font-bold text-stone-700 dark:text-stone-200">
              {m.resultsCount.replace("{count}", String(data.total))}
            </p>
            <div className="ms-auto flex flex-wrap gap-2">
              <a href={exportCsv} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-teal-700/30 px-4 py-2 text-sm font-bold text-teal-800 transition-colors hover:border-teal-700 dark:text-teal-200">
                <Icon name="download" className="h-4 w-4" />
                {m.exportCsv}
              </a>
              <a href={exportExcel} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-teal-700/30 px-4 py-2 text-sm font-bold text-teal-800 transition-colors hover:border-teal-700 dark:text-teal-200">
                <Icon name="download" className="h-4 w-4" />
                {m.exportExcel}
              </a>
            </div>
          </div>

          {data.students.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{m.noResultsTitle}</h2>
              <p className="mt-2 text-stone-600 dark:text-stone-300">{m.noResultsBody}</p>
            </div>
          ) : (
            <>
              <div className="mt-4 hidden overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm md:block dark:border-stone-800 dark:bg-stone-900">
                <table className="w-full min-w-[820px] border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                      <th scope="col" className={thClass}>{m.codeLabel}</th>
                      <th scope="col" className={thClass}>{m.nameLabel}</th>
                      <th scope="col" className={thClass}>{m.classColumn}</th>
                      <th scope="col" className={thClass}>{m.guardianColumn}</th>
                      <th scope="col" className={thClass}>{m.statusColumn}</th>
                      <th scope="col" className={thClass}>{m.actionsColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.students.map((student) => (
                      <tr key={student.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                        <td className={tdClass}>
                          <span className="font-mono font-bold text-teal-800 dark:text-teal-200" dir="ltr">{student.studentCode}</span>
                        </td>
                        <td className={tdClass}>
                          <Link href={`/${lang}/admin/students/${student.id}`} className="font-extrabold text-stone-900 hover:text-teal-800 dark:text-white dark:hover:text-teal-200">
                            {lang === "ar" ? student.fullNameAr : student.fullNameEn}
                          </Link>
                          <span className="block text-sm text-stone-500 dark:text-stone-400">
                            {lang === "ar" ? student.fullNameEn : student.fullNameAr}
                          </span>
                          {student.deletedAt ? (
                            <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-extrabold text-red-800 dark:bg-red-950/50 dark:text-red-200">
                              {m.deletedBadge}
                            </span>
                          ) : null}
                        </td>
                        <td className={tdClass}>
                          {student.class ? (
                            <>
                              <span className="font-bold text-stone-800 dark:text-stone-100">
                                {lang === "ar" ? student.class.gradeNameAr : student.class.gradeNameEn} · {student.class.name}
                              </span>
                              <span className="block text-sm text-stone-500 dark:text-stone-400">{student.class.yearName}</span>
                            </>
                          ) : (
                            <span className="text-stone-400">{m.notAssigned}</span>
                          )}
                        </td>
                        <td className={tdClass}>
                          {student.primaryGuardian ? (
                            <>
                              <span className="font-bold text-stone-800 dark:text-stone-100">
                                {lang === "ar" ? student.primaryGuardian.fullNameAr : student.primaryGuardian.fullNameEn}
                              </span>
                              <span className="block text-sm text-stone-500" dir="ltr">{student.primaryGuardian.phone}</span>
                            </>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                        <td className={tdClass}>
                          <span className={cn("inline-block rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[student.status])}>
                            {m.statusLabels[student.status as keyof typeof m.statusLabels] ?? student.status}
                          </span>
                        </td>
                        <td className={tdClass}>
                          <StudentRowActions lang={lang} dict={dict} studentId={student.id} deleted={Boolean(student.deletedAt)} compact canDelete={canDelete} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="mt-4 space-y-4 md:hidden">
                {data.students.map((student) => (
                  <li key={student.id} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link href={`/${lang}/admin/students/${student.id}`} className="text-lg font-extrabold text-stone-900 dark:text-white">
                          {lang === "ar" ? student.fullNameAr : student.fullNameEn}
                        </Link>
                        <p className="font-mono text-sm font-bold text-teal-800 dark:text-teal-200" dir="ltr">{student.studentCode}</p>
                        <p className="text-sm text-stone-500 dark:text-stone-400">
                          {student.class
                            ? `${lang === "ar" ? student.class.gradeNameAr : student.class.gradeNameEn} · ${student.class.name} · ${student.class.yearName}`
                            : m.notAssigned}
                        </p>
                      </div>
                      <span className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[student.status])}>
                        {m.statusLabels[student.status as keyof typeof m.statusLabels] ?? student.status}
                      </span>
                    </div>
                    <div className="mt-3">
                      <StudentRowActions lang={lang} dict={dict} studentId={student.id} deleted={Boolean(student.deletedAt)} compact canDelete={canDelete} />
                    </div>
                  </li>
                ))}
              </ul>

              <Pagination
                basePath={`/${lang}/admin/students`}
                params={paginationParams}
                page={data.page}
                totalPages={data.totalPages}
                previousLabel={m.previous}
                nextLabel={m.next}
                pageLabel={m.pageOf.replace("{page}", String(data.page)).replace("{total}", String(data.totalPages))}
              />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export default async function StudentsPage({ params, searchParams }: PageProps<"/[lang]/admin/students">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const m = dict.students.module;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
            {dict.students.title}
          </h1>
          <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">{m.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/${lang}/admin/students/import`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-stone-300 px-5 py-2.5 font-bold text-stone-700 transition-colors hover:border-teal-700 hover:text-teal-800 dark:border-stone-600 dark:text-stone-200"
          >
            <Icon name="upload" className="h-4 w-4" />
            {m.importStudents}
          </Link>
          <Link
            href={`/${lang}/admin/students/new`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-500 px-6 py-2.5 font-extrabold text-stone-950 shadow-md shadow-amber-500/30 transition-all hover:-translate-y-0.5 hover:bg-amber-400"
          >
            <Icon name="plus" className="h-4 w-4" />
            {m.addStudent}
          </Link>
        </div>
      </div>

      <div className="mt-8">
        <Suspense
          fallback={
            <div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />
          }
        >
          <StudentListSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
