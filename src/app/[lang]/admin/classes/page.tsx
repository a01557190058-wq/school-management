import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { Icon } from "@/components/ui/icons";
import { ClassForm, DeleteEntityButton } from "@/components/admin/ManagementForms";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";
import { deleteClass } from "./actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function ClassesSection({ lang, dict, searchParams }: { lang: Locale; dict: Dictionary; searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (!hasPermission(user, "classes:manage")) {
    return <ForbiddenPanel title={dict.admin.forbidden.title} body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user?.role ?? "GUARDIAN"])} />;
  }

  const query = await searchParams;
  const str = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const editId = str("edit");
  const gradeFilter = str("gradeId");
  const yearFilter = str("yearId");
  const c = dict.admin.classes;

  let dbError = false;
  let classes: Prisma.ClassGetPayload<{
    include: {
      grade: true;
      academicYear: true;
      homeroomTeacher: { select: { fullName: true } };
      _count: { select: { students: { where: { deletedAt: null } } } };
    };
  }>[] = [];
  let grades: Array<{ id: string; level: number; nameEn: string; nameAr: string }> = [];
  let years: Array<{ id: string; name: string }> = [];
  let teachers: Array<{ id: string; fullName: string; email: string }> = [];
  let editing: (typeof classes)[number] | null = null;

  try {
    const where: Parameters<typeof prisma.class.findMany>[0] extends never ? never : Record<string, unknown> = {};
    if (gradeFilter) where.gradeId = gradeFilter;
    if (yearFilter) where.academicYearId = yearFilter;

    [classes, grades, years, teachers] = await Promise.all([
      prisma.class.findMany({
        where: where as never,
        orderBy: [{ academicYear: { isCurrent: "desc" } }, { grade: { level: "asc" } }, { name: "asc" }],
        include: {
          grade: true,
          academicYear: true,
          homeroomTeacher: { select: { fullName: true } },
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
      }),
      prisma.grade.findMany({ orderBy: { level: "asc" }, select: { id: true, level: true, nameEn: true, nameAr: true } }),
      prisma.academicYear.findMany({ orderBy: { name: "desc" }, select: { id: true, name: true } }),
      prisma.user.findMany({ where: { role: "TEACHER", isActive: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, email: true } }),
    ]);

    if (editId) {
      editing =
        (await prisma.class.findUnique({
          where: { id: editId },
          include: {
            grade: true,
            academicYear: true,
            homeroomTeacher: { select: { fullName: true } },
            _count: { select: { students: { where: { deletedAt: null } } } },
          },
        })) ?? null;
    }
  } catch {
    dbError = true;
  }

  const gradeOptions = grades.map((g) => ({ id: g.id, label: lang === "ar" ? g.nameAr : g.nameEn }));
  const yearOptions = years.map((y) => ({ id: y.id, label: y.name }));
  const th = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const td = "px-4 py-3.5 align-middle";
  const selectClass =
    "mt-1.5 min-h-11 w-full rounded-2xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";

  return (
    <div>
      {dbError ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="font-extrabold text-amber-900 dark:text-amber-100">{dict.admin.dbUnavailableTitle}</h2>
          <p className="mt-1 text-amber-800 dark:text-amber-200">{dict.admin.dbUnavailableBody}</p>
        </div>
      ) : null}

      <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{editing ? c.editTitle : c.createTitle}</h2>
        <div className="mt-5">
          <ClassForm
            lang={lang}
            dict={dict}
            grades={gradeOptions}
            years={yearOptions}
            teachers={teachers}
            initial={
              editing
                ? {
                    id: editing.id,
                    name: editing.name,
                    gradeId: editing.gradeId,
                    academicYearId: editing.academicYearId,
                    homeroomTeacherId: editing.homeroomTeacherId,
                    room: editing.room,
                    capacity: editing.capacity,
                  }
                : undefined
            }
          />
        </div>
      </section>

      <form method="get" action={`/${lang}/admin/classes`} className="mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="class-filter-grade" className="text-sm font-bold text-stone-700 dark:text-stone-200">{c.gradeLabel}</label>
            <select id="class-filter-grade" name="gradeId" defaultValue={gradeFilter} className={selectClass}>
              <option value="">{c.allGrades}</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>{lang === "ar" ? g.nameAr : g.nameEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="class-filter-year" className="text-sm font-bold text-stone-700 dark:text-stone-200">{c.yearLabel}</label>
            <select id="class-filter-year" name="yearId" defaultValue={yearFilter} className={selectClass}>
              <option value="">{c.allYears}</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>{y.name}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-6 py-2.5 font-bold text-white shadow-md shadow-teal-900/20 transition-colors hover:bg-teal-600">
              <Icon name="search" className="h-4 w-4" />
              {c.filter}
            </button>
          </div>
        </div>
      </form>

      {classes.length === 0 && !dbError ? (
        <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{c.emptyTitle}</h2>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                <th scope="col" className={th}>{c.nameLabel}</th>
                <th scope="col" className={th}>{c.gradeLabel}</th>
                <th scope="col" className={th}>{c.yearLabel}</th>
                <th scope="col" className={th}>{c.teacherLabel}</th>
                <th scope="col" className={th}>{c.roomLabel}</th>
                <th scope="col" className={th}>{c.studentsCount}</th>
                <th scope="col" className={th}></th>
              </tr>
            </thead>
            <tbody>
              {classes.map((klass) => (
                <tr key={klass.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                  <td className={`${td} font-extrabold text-stone-900 dark:text-white`} dir="ltr">{klass.name}</td>
                  <td className={td}>{lang === "ar" ? klass.grade.nameAr : klass.grade.nameEn}</td>
                  <td className={td}><span dir="ltr">{klass.academicYear.name}</span></td>
                  <td className={td}>{klass.homeroomTeacher?.fullName ?? "—"}</td>
                  <td className={td}>{klass.room ?? "—"}</td>
                  <td className={td}>
                    <span dir="ltr">{klass._count.students}</span>
                    <span className="text-stone-400"> / {klass.capacity}</span>
                  </td>
                  <td className={td}>
                    <span className="flex flex-wrap items-start gap-1.5">
                      <Link href={`/${lang}/admin/classes?edit=${klass.id}`} className="inline-flex min-h-9 items-center rounded-full bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200">
                        {dict.admin.edit}
                      </Link>
                      <DeleteEntityButton dict={dict} id={klass.id} action={deleteClass.bind(null, lang)} inUseError={c.inUseError} />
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

export default async function AdminClassesPage({ params, searchParams }: PageProps<"/[lang]/admin/classes">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{dict.admin.classes.title}</h1>
      <p className="mt-1 max-w-2xl text-stone-600 dark:text-stone-300">{dict.admin.classes.subtitle}</p>
      <div className="mt-8">
        <Suspense fallback={<div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />}>
          <ClassesSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
