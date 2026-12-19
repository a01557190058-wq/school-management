import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { AnnouncementForm, DeleteEntityButton } from "@/components/admin/ManagementForms";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";
import { deleteAnnouncement } from "./actions";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function AnnouncementsSection({ lang, dict, searchParams }: { lang: Locale; dict: Dictionary; searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (!hasPermission(user, "announcements:manage")) {
    return <ForbiddenPanel title={dict.admin.forbidden.title} body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user?.role ?? "GUARDIAN"])} />;
  }

  const query = await searchParams;
  const editId = typeof query.edit === "string" ? query.edit : "";
  const a = dict.admin.announcementsAdmin;

  let dbError = false;
  let announcements: Prisma.AnnouncementGetPayload<{
    include: {
      author: { select: { fullName: true } };
      academicYear: { select: { name: true } };
      grade: { select: { nameEn: true; nameAr: true } };
      class: {
        include: {
          grade: { select: { nameEn: true; nameAr: true } };
          academicYear: { select: { name: true } };
        };
      };
    };
  }>[] = [];
  let years: Array<{ id: string; name: string }> = [];
  let grades: Array<{ id: string; nameEn: string; nameAr: string }> = [];
  let classes: Array<{ id: string; name: string; grade: { nameEn: string; nameAr: string }; academicYear: { name: string } }> = [];
  let editing: (typeof announcements)[number] | null = null;

  try {
    [announcements, years, grades, classes] = await Promise.all([
      prisma.announcement.findMany({
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        include: {
          author: { select: { fullName: true } },
          academicYear: { select: { name: true } },
          grade: { select: { nameEn: true, nameAr: true } },
          class: { include: { grade: { select: { nameEn: true, nameAr: true } }, academicYear: { select: { name: true } } } },
        },
      }),
      prisma.academicYear.findMany({ orderBy: { name: "desc" }, select: { id: true, name: true } }),
      prisma.grade.findMany({ orderBy: { level: "asc" }, select: { id: true, nameEn: true, nameAr: true } }),
      prisma.class.findMany({
        orderBy: [{ academicYear: { isCurrent: "desc" } }, { grade: { level: "asc" } }, { name: "asc" }],
        include: { grade: { select: { nameEn: true, nameAr: true } }, academicYear: { select: { name: true } } },
        take: 300,
      }),
    ]);
    if (editId) {
      editing = announcements.find((item) => item.id === editId) ?? null;
    }
  } catch {
    dbError = true;
  }

  const yearOptions = years.map((y) => ({ id: y.id, label: y.name }));
  const gradeOptions = grades.map((g) => ({ id: g.id, label: lang === "ar" ? g.nameAr : g.nameEn }));
  const classOptions = classes.map((c) => ({
    id: c.id,
    label: `${lang === "ar" ? c.grade.nameAr : c.grade.nameEn} · ${c.name} · ${c.academicYear.name}`,
  }));

  const th = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const td = "px-4 py-3.5 align-top";

  return (
    <div>
      {dbError ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="font-extrabold text-amber-900 dark:text-amber-100">{dict.admin.dbUnavailableTitle}</h2>
          <p className="mt-1 text-amber-800 dark:text-amber-200">{dict.admin.dbUnavailableBody}</p>
        </div>
      ) : null}

      <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{editing ? a.editTitle : a.createTitle}</h2>
        <div className="mt-5">
          <AnnouncementForm
            lang={lang}
            dict={dict}
            years={yearOptions}
            grades={gradeOptions}
            classes={classOptions}
            initial={
              editing
                ? {
                    id: editing.id,
                    titleEn: editing.titleEn,
                    titleAr: editing.titleAr,
                    bodyEn: editing.bodyEn,
                    bodyAr: editing.bodyAr,
                    audience: editing.audience,
                    priority: editing.priority,
                    isPinned: editing.isPinned,
                    publishedAt: toLocalInputValue(editing.publishedAt),
                    expiresAt: editing.expiresAt ? toLocalInputValue(editing.expiresAt) : "",
                    academicYearId: editing.academicYearId,
                    gradeId: editing.gradeId,
                    classId: editing.classId,
                  }
                : { publishedAt: toLocalInputValue(new Date()) } as never
            }
          />
        </div>
      </section>

      {announcements.length === 0 && !dbError ? (
        <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{a.emptyTitle}</h2>
          <p className="mt-2 text-stone-600 dark:text-stone-300">{a.emptyBody}</p>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                <th scope="col" className={th}>{a.titleArLabel.replace(" *", "")}</th>
                <th scope="col" className={th}>{a.audienceLabel}</th>
                <th scope="col" className={th}>{a.priorityLabel}</th>
                <th scope="col" className={th}>{a.publishedAtLabel}</th>
                <th scope="col" className={th}>{a.authorLabel}</th>
                <th scope="col" className={th}></th>
              </tr>
            </thead>
            <tbody>
              {announcements.map((item) => (
                <tr key={item.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                  <td className={td}>
                    <span className="font-extrabold text-stone-900 dark:text-white">
                      {lang === "ar" ? item.titleAr : item.titleEn}
                    </span>
                    {item.isPinned ? (
                      <span className="ms-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-extrabold text-stone-950">
                        {a.pinnedLabel}
                      </span>
                    ) : null}
                    <span className="block max-w-md truncate text-sm text-stone-500 dark:text-stone-400">
                      {lang === "ar" ? item.titleEn : item.titleAr}
                    </span>
                  </td>
                  <td className={td}>{a.audienceLabels[item.audience]}</td>
                  <td className={td}>
                    <span className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-extrabold",
                      item.priority === "URGENT" ? "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-200" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
                    )}>
                      {a.priorityLabels[item.priority]}
                    </span>
                  </td>
                  <td className={td}>{formatDate(item.publishedAt, lang)}</td>
                  <td className={td}>{item.author.fullName}</td>
                  <td className={td}>
                    <span className="flex flex-wrap items-start gap-1.5">
                      <Link href={`/${lang}/admin/announcements?edit=${item.id}`} className="inline-flex min-h-9 items-center rounded-full bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200">
                        {dict.admin.edit}
                      </Link>
                      <DeleteEntityButton dict={dict} id={item.id} action={deleteAnnouncement.bind(null, lang)} />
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

export default async function AdminAnnouncementsPage({ params, searchParams }: PageProps<"/[lang]/admin/announcements">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{dict.admin.announcementsAdmin.title}</h1>
      <p className="mt-1 max-w-2xl text-stone-600 dark:text-stone-300">{dict.admin.announcementsAdmin.subtitle}</p>
      <div className="mt-8">
        <Suspense fallback={<div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />}>
          <AnnouncementsSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
