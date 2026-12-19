import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { DeleteEntityButton, GradeForm } from "@/components/admin/ManagementForms";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";
import { deleteGrade } from "./actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function GradesSection({ lang, dict, searchParams }: { lang: Locale; dict: Dictionary; searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (!hasPermission(user, "grades:manage")) {
    return <ForbiddenPanel title={dict.admin.forbidden.title} body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user?.role ?? "GUARDIAN"])} />;
  }

  const query = await searchParams;
  const editId = typeof query.edit === "string" ? query.edit : "";

  let dbError = false;
  let grades: Prisma.GradeGetPayload<{
    include: { _count: { select: { classes: true; applications: true } } };
  }>[] = [];
  try {
    grades = await prisma.grade.findMany({
      orderBy: { level: "asc" },
      include: { _count: { select: { classes: true, applications: true } } },
    });
  } catch {
    dbError = true;
  }

  const editing = grades.find((g) => g.id === editId);
  const g = dict.admin.grades;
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
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{editing ? g.editTitle : g.createTitle}</h2>
        <div className="mt-5">
          <GradeForm
            lang={lang}
            dict={dict}
            initial={editing ? { id: editing.id, level: editing.level, nameEn: editing.nameEn, nameAr: editing.nameAr, stage: editing.stage } : undefined}
          />
        </div>
      </section>

      {grades.length === 0 && !dbError ? (
        <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{g.emptyTitle}</h2>
          <p className="mt-2 text-stone-600 dark:text-stone-300">{g.emptyBody}</p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                <th scope="col" className={th}>{g.levelLabel}</th>
                <th scope="col" className={th}>{g.nameArLabel}</th>
                <th scope="col" className={th}>{g.nameEnLabel}</th>
                <th scope="col" className={th}>{g.stageLabel}</th>
                <th scope="col" className={th}>{g.classesCount}</th>
                <th scope="col" className={th}>{g.applicationsCount}</th>
                <th scope="col" className={th}></th>
              </tr>
            </thead>
            <tbody>
              {grades.map((grade) => (
                <tr key={grade.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                  <td className={`${td} font-extrabold text-teal-800 dark:text-teal-200`} dir="ltr">{grade.level}</td>
                  <td className={`${td} font-bold text-stone-900 dark:text-white`}>{grade.nameAr}</td>
                  <td className={td} dir="ltr">{grade.nameEn}</td>
                  <td className={td}>{g.stageLabels[grade.stage]}</td>
                  <td className={td}>{grade._count.classes}</td>
                  <td className={td}>{grade._count.applications}</td>
                  <td className={td}>
                    <span className="flex flex-wrap items-start gap-1.5">
                      <Link href={`/${lang}/admin/grades?edit=${grade.id}`} className="inline-flex min-h-9 items-center rounded-full bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200">
                        {dict.admin.edit}
                      </Link>
                      <DeleteEntityButton dict={dict} id={grade.id} action={deleteGrade.bind(null, lang)} inUseError={g.inUseError} />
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

export default async function AdminGradesPage({ params, searchParams }: PageProps<"/[lang]/admin/grades">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{dict.admin.grades.title}</h1>
      <p className="mt-1 max-w-2xl text-stone-600 dark:text-stone-300">{dict.admin.grades.subtitle}</p>
      <div className="mt-8">
        <Suspense fallback={<div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />}>
          <GradesSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
