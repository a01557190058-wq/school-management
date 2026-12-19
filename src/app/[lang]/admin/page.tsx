import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/auth";
import { Icon, type IconName } from "@/components/ui/icons";
import { ApplicationsBarChart, HorizontalBars } from "@/components/admin/charts";

export const instant = false;

interface StatCard {
  label: string;
  value: number;
  icon: IconName;
  href: string;
}

export default async function AdminDashboardPage({ params }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const d = dict.admin.dashboard;
  const user = await getCurrentUser();

  let dbError = false;
  let stats: StatCard[] = [];
  let weeks: Array<{ label: string; value: number }> = [];
  let gradeRows: Array<{ label: string; value: number }> = [];
  let recentApplications: Prisma.ApplicationGetPayload<{
    include: { desiredGrade: true };
  }>[] = [];
  let recentActivity: Prisma.AuditLogGetPayload<{
    include: { actor: { select: { fullName: true } } };
  }>[] = [];

  try {
    await io();
    const now = new Date();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const start = new Date(now.getTime() - (11 - i) * weekMs);
      start.setHours(0, 0, 0, 0);
      return { start, label: new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", { month: "short", day: "numeric" }).format(start) };
    });

    const [
      studentCount,
      applicationCount,
      pendingCount,
      acceptedCount,
      teacherCount,
      guardianCount,
      classCount,
      announcementCount,
      recentAppsRaw,
      recentAuditRaw,
      gradesWithClasses,
      applicationsInWindow,
    ] = await Promise.all([
      prisma.student.count({ where: { deletedAt: null } }),
      prisma.application.count(),
      prisma.application.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
      prisma.application.count({ where: { status: "ACCEPTED" } }),
      prisma.user.count({ where: { role: "TEACHER", isActive: true } }),
      prisma.guardian.count(),
      prisma.class.count(),
      prisma.announcement.count({ where: { publishedAt: { lte: now } } }),
      prisma.application.findMany({
        orderBy: { submittedAt: "desc" },
        take: 5,
        include: { desiredGrade: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { actor: { select: { fullName: true } } },
      }),
      prisma.grade.findMany({
        orderBy: { level: "asc" },
        include: {
          classes: {
            select: { _count: { select: { students: { where: { deletedAt: null } } } } },
          },
        },
      }),
      prisma.application.findMany({
        where: { submittedAt: { gte: buckets[0]?.start ?? now } },
        select: { submittedAt: true },
      }),
    ]);

    stats = [
      { label: d.stats.students, value: studentCount, icon: "users", href: `/${lang}/admin/students` },
      { label: d.stats.applications, value: applicationCount, icon: "file", href: `/${lang}/admin/applications` },
      { label: d.stats.pending, value: pendingCount, icon: "clock", href: `/${lang}/admin/applications?status=UNDER_REVIEW` },
      { label: d.stats.accepted, value: acceptedCount, icon: "check", href: `/${lang}/admin/applications?status=ACCEPTED` },
      { label: d.stats.teachers, value: teacherCount, icon: "cap", href: `/${lang}/admin/classes` },
      { label: d.stats.guardians, value: guardianCount, icon: "heart", href: `/${lang}/admin/students` },
      { label: d.stats.classes, value: classCount, icon: "library", href: `/${lang}/admin/classes` },
      { label: d.stats.announcements, value: announcementCount, icon: "megaphone", href: `/${lang}/admin/announcements` },
    ];

    weeks = buckets.map((bucket, i) => {
      const next = buckets[i + 1]?.start ?? new Date(now.getTime() + weekMs);
      return {
        label: bucket.label,
        value: applicationsInWindow.filter((a) => a.submittedAt >= bucket.start && a.submittedAt < next).length,
      };
    });

    gradeRows = gradesWithClasses.map((grade) => ({
      label: lang === "ar" ? grade.nameAr : grade.nameEn,
      value: grade.classes.reduce((sum, c) => sum + c._count.students, 0),
    }));

    recentApplications = recentAppsRaw;
    recentActivity = recentAuditRaw;
  } catch {
    dbError = true;
  }

  const cardClass =
    "rounded-3xl border border-stone-200 bg-white p-6 shadow-sm dark:border-stone-800 dark:bg-stone-900";

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{d.title}</h1>
      <p className="mt-1 text-stone-600 dark:text-stone-300">{d.subtitle}</p>

      {dbError ? (
        <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{dict.admin.dbUnavailableTitle}</h2>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{dict.admin.dbUnavailableBody}</p>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <Link key={stat.label} href={stat.href} className={`${cardClass} group transition-all duration-300 hover:-translate-y-1 hover:shadow-lg`}>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-700/10 text-teal-800 transition-colors group-hover:bg-teal-700 group-hover:text-white dark:bg-teal-400/10 dark:text-teal-200">
                  <Icon name={stat.icon} className="h-6 w-6" />
                </span>
                <span className="mt-3 block text-3xl font-extrabold text-stone-900 tabular-nums dark:text-white">
                  {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB").format(stat.value)}
                </span>
                <span className="mt-0.5 block font-semibold text-stone-600 dark:text-stone-300">{stat.label}</span>
              </Link>
            ))}
          </div>

          {/* Charts */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className={cardClass} aria-label={d.applicationsChartTitle}>
              <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">{d.applicationsChartTitle}</h2>
              <p className="text-sm text-stone-500 dark:text-stone-400">{d.applicationsChartSubtitle}</p>
              <div className="mt-5">
                <ApplicationsBarChart data={weeks} />
              </div>
            </section>

            <section className={cardClass} aria-label={d.studentsByGradeTitle}>
              <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">{d.studentsByGradeTitle}</h2>
              <p className="text-sm text-stone-500 dark:text-stone-400">{d.studentsByGradeSubtitle}</p>
              <div className="mt-5">
                <HorizontalBars rows={gradeRows} />
              </div>
            </section>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Recent applications */}
            <section className={cardClass} aria-label={d.recentApplicationsTitle}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">{d.recentApplicationsTitle}</h2>
                <Link href={`/${lang}/admin/applications`} className="inline-flex items-center gap-1 font-bold text-teal-800 hover:text-amber-600 dark:text-teal-200">
                  {d.viewAll}
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </div>
              {recentApplications.length === 0 ? (
                <p className="mt-4 text-stone-500 dark:text-stone-400">{d.noApplications}</p>
              ) : (
                <ul className="mt-4 divide-y divide-stone-100 dark:divide-stone-800">
                  {recentApplications.map((app) => (
                    <li key={app.id} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <Link href={`/${lang}/admin/applications/${app.id}`} className="block truncate font-extrabold text-stone-900 hover:text-teal-800 dark:text-white">
                          {lang === "ar" ? app.applicantFullNameAr : app.applicantFullNameEn}
                        </Link>
                        <span className="block truncate text-sm text-stone-500 dark:text-stone-400">
                          <span dir="ltr" className="font-mono">{app.applicationNumber}</span> ·{" "}
                          {formatDate(app.submittedAt, lang as Locale)}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        {dict.applications.inbox.statusLabels[app.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Recent activity + quick actions */}
            <div className="space-y-6">
              <section className={cardClass} aria-label={d.quickActionsTitle}>
                <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">{d.quickActionsTitle}</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {hasPermission(user, "students:create") ? (
                    <Link href={`/${lang}/admin/students/new`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 font-extrabold text-stone-950 shadow-md shadow-amber-500/30 transition-all hover:-translate-y-0.5 hover:bg-amber-400">
                      <Icon name="plus" className="h-4 w-4" />
                      {d.quickAddStudent}
                    </Link>
                  ) : null}
                  <Link href={`/${lang}/admin/applications`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 font-bold text-white shadow-md shadow-teal-900/20 transition-colors hover:bg-teal-600">
                    <Icon name="file" className="h-4 w-4" />
                    {d.quickReviewApplications}
                  </Link>
                  {hasPermission(user, "students:import") ? (
                    <Link href={`/${lang}/admin/students/import`} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-stone-300 px-5 py-2.5 font-bold text-stone-700 transition-colors hover:border-teal-700 dark:border-stone-600 dark:text-stone-200">
                      <Icon name="upload" className="h-4 w-4" />
                      {d.quickImport}
                    </Link>
                  ) : null}
                </div>
              </section>

              <section className={cardClass} aria-label={d.recentActivityTitle}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-extrabold text-stone-900 dark:text-white">{d.recentActivityTitle}</h2>
                  {hasPermission(user, "audit:view") ? (
                    <Link href={`/${lang}/admin/audit-logs`} className="inline-flex items-center gap-1 font-bold text-teal-800 hover:text-amber-600 dark:text-teal-200">
                      {d.viewAll}
                      <Icon name="arrow" className="h-4 w-4" />
                    </Link>
                  ) : null}
                </div>
                {recentActivity.length === 0 ? (
                  <p className="mt-4 text-stone-500 dark:text-stone-400">{d.noActivity}</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {recentActivity.map((log) => (
                      <li key={log.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-extrabold text-white">
                          {log.action.replaceAll("_", " ")}
                        </span>
                        <span className="font-bold text-stone-800 dark:text-stone-100">
                          {log.entityType}
                        </span>
                        <span className="text-stone-500 dark:text-stone-400">
                          {log.actor?.fullName ?? dict.auditLog.system} · {formatDate(log.createdAt, lang as Locale)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
