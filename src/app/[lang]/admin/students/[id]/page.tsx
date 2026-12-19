import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getStudentFormOptions, getStudentProfile } from "@/lib/students";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { ClassAssignForm, StudentRowActions } from "@/components/students/StudentActions";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

// Detail-by-id pages are inherently dynamic (DB lookup by id): allow blocking renders.
export const instant = false;

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200",
  SUSPENDED: "bg-red-100 text-red-900 dark:bg-red-950/50 dark:text-red-200",
  ON_LEAVE: "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200",
  GRADUATED: "bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200",
  WITHDRAWN: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
};

async function AgeValue({ dob, template }: { dob: Date; template: string }) {
  await io();
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age -= 1;
  return <>{template.replace("{age}", String(Math.max(age, 0)))}</>;
}

function DetailRow({ label, children, ltr = false }: { label: string; children: React.ReactNode; ltr?: boolean }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{label}</dt>
      <dd className="mt-0.5 font-bold text-stone-900 dark:text-white" dir={ltr ? "ltr" : undefined}>
        {children}
      </dd>
    </div>
  );
}

export default async function StudentProfilePage({ params }: PageProps<"/[lang]/admin/students/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const p = dict.students.profile;
  const m = dict.students.module;

  let student: Awaited<ReturnType<typeof getStudentProfile>> = null;
  let classes: Awaited<ReturnType<typeof getStudentFormOptions>>["classes"] = [];
  let auditLogs: Prisma.AuditLogGetPayload<{
    include: { actor: { select: { fullName: true; email: true } } };
  }>[] = [];
  let dbError = false;
  const canDelete = hasPermission(await getCurrentUser(), "students:delete");
  try {
    student = await getStudentProfile(id);
    if (student) {
      const [options, logs] = await Promise.all([
        getStudentFormOptions(),
        prisma.auditLog.findMany({
          where: { entityType: "Student", entityId: id },
          include: { actor: { select: { fullName: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
      ]);
      classes = options.classes;
      auditLogs = logs;
    }
  } catch {
    dbError = true;
  }

  if (!dbError && !student) notFound();

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">{children}</div>
  );

  if (dbError || !student) {
    return shell(
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
        <h1 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{m.dbUnavailableTitle}</h1>
        <p className="mt-2 text-amber-800 dark:text-amber-200">{m.dbUnavailableBody}</p>
      </div>,
    );
  }

  const name = lang === "ar" ? student.fullNameAr : student.fullNameEn;
  const otherName = lang === "ar" ? student.fullNameEn : student.fullNameAr;
  const initials = name.trim().slice(0, 2).toUpperCase();
  const isDeleted = Boolean(student.deletedAt);

  const docList = (docs: typeof student.documents) =>
    docs.length === 0 ? (
      <p className="text-stone-500 dark:text-stone-400">{p.noDocuments}</p>
    ) : (
      <ul className="space-y-2.5">
        {docs.map((doc) => (
          <li key={doc.id} className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-[#faf9f6] px-4 py-3 dark:bg-stone-800/60">
            <Icon name="file" className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
            <span className="min-w-0 flex-1 truncate font-bold text-stone-800 dark:text-stone-100" title={doc.fileName}>
              {doc.fileName}
            </span>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
              {doc.type.replaceAll("_", " ")}
            </span>
            <time className="text-sm text-stone-500 dark:text-stone-400" dateTime={doc.createdAt.toISOString()}>
              {formatDate(doc.createdAt, lang as Locale)}
            </time>
          </li>
        ))}
      </ul>
    );

  return shell(
    <>
      <Link
        href={`/${lang}/admin/students`}
        className="inline-flex items-center gap-1.5 font-bold text-teal-800 transition-colors hover:text-amber-600 dark:text-teal-200 dark:hover:text-amber-300"
      >
        <Icon name="arrow" className="h-4 w-4 rotate-180" />
        {p.backToList}
      </Link>

      {isDeleted ? (
        <div className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30" role="alert">
          <h2 className="text-lg font-extrabold text-red-900 dark:text-red-100">{p.deletedTitle}</h2>
          <p className="mt-1 text-red-800 dark:text-red-200">{p.deletedBody}</p>
          <div className="mt-4">
            <StudentRowActions lang={lang} dict={dict} studentId={student.id} deleted canDelete={canDelete} />
          </div>
        </div>
      ) : null}

      {/* Header */}
      <div className="mt-6 flex flex-wrap items-center gap-5 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-700 to-teal-900 text-2xl font-extrabold text-white shadow-lg shadow-teal-900/20">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{name}</h1>
          <p className="text-stone-500 dark:text-stone-400">{otherName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span dir="ltr" className="rounded-full bg-stone-100 px-3 py-1 font-mono text-sm font-bold text-teal-800 dark:bg-stone-800 dark:text-teal-200">
              {student.studentCode}
            </span>
            <span className={cn("rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[student.status])}>
              {m.statusLabels[student.status as keyof typeof m.statusLabels] ?? student.status}
            </span>
            {isDeleted ? (
              <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-extrabold text-red-800 dark:bg-red-950/50 dark:text-red-200">
                {m.deletedBadge}
              </span>
            ) : null}
          </div>
        </div>
        {!isDeleted ? (
          <div className="flex flex-wrap gap-2">
            <StudentRowActions lang={lang} dict={dict} studentId={student.id} deleted={false} canDelete={canDelete} />
            <Link
              href={`/${lang}/admin/students/${student.id}/edit`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 font-extrabold text-stone-950 shadow-md shadow-amber-500/30 transition-all hover:-translate-y-0.5 hover:bg-amber-400"
            >
              <Icon name="edit" className="h-4 w-4" />
              {p.editStudent}
            </Link>
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Details */}
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{dict.students.title}</h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <DetailRow label={p.dobLabel}>
              {formatDate(student.dateOfBirth, lang as Locale)}{" "}
              <span className="font-semibold text-stone-500 dark:text-stone-400">
                (
                <Suspense fallback="—">
                  <AgeValue dob={student.dateOfBirth} template={p.ageLabel} />
                </Suspense>
                )
              </span>
            </DetailRow>
            <DetailRow label={p.genderLabel}>{m.genderLabels[student.gender]}</DetailRow>
            {student.email ? <DetailRow label={p.emailLabel} ltr>{student.email}</DetailRow> : null}
            {student.phone ? <DetailRow label={p.phoneLabel} ltr>{student.phone}</DetailRow> : null}
            {student.address ? (
              <div className="sm:col-span-2">
                <DetailRow label={p.addressLabel}>{student.address}</DetailRow>
              </div>
            ) : null}
            <DetailRow label={p.createdLabel}>{formatDate(student.createdAt, lang as Locale)}</DetailRow>
            <DetailRow label={p.updatedLabel}>{formatDate(student.updatedAt, lang as Locale)}</DetailRow>
          </dl>
        </section>

        {/* Enrollment + assignment */}
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{p.enrollmentTitle}</h2>
          {student.class ? (
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <DetailRow label={p.classLabel}>
                {student.class.name} · {student.class.room ?? "—"}
              </DetailRow>
              <DetailRow label={p.gradeLabel}>
                {lang === "ar" ? student.class.grade.nameAr : student.class.grade.nameEn}
              </DetailRow>
              <DetailRow label={p.yearLabel}>{student.class.academicYear.name}</DetailRow>
              <DetailRow label={p.teacherLabel}>{student.class.homeroomTeacher?.fullName ?? "—"}</DetailRow>
            </dl>
          ) : (
            <p className="mt-4 font-semibold text-stone-500 dark:text-stone-400">{p.noClassAssigned}</p>
          )}
          <div className="mt-6 border-t border-stone-100 pt-5 dark:border-stone-800">
            <h3 className="mb-3 font-extrabold text-stone-900 dark:text-white">{p.manageClassTitle}</h3>
            <ClassAssignForm lang={lang} dict={dict} studentId={student.id} classes={classes} currentClassId={student.classId} />
          </div>
        </section>

        {/* Guardians */}
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{p.guardiansTitle}</h2>
          {student.guardianLinks.length === 0 ? (
            <p className="mt-4 text-stone-500 dark:text-stone-400">{p.noGuardians}</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {student.guardianLinks.map((link) => (
                <li key={link.guardianId} className="rounded-2xl bg-[#faf9f6] p-4 dark:bg-stone-800/60">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-stone-900 dark:text-white">
                      {lang === "ar" ? link.guardian.fullNameAr : link.guardian.fullNameEn}
                    </span>
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-extrabold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                      {m.relationshipLabels[link.relationship]}
                    </span>
                    {link.isPrimary ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        {p.primaryBadge}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
                    <a href={`tel:${link.guardian.phone}`} dir="ltr" className="font-semibold hover:text-teal-800">{link.guardian.phone}</a>
                    {link.guardian.email ? (
                      <>
                        {" · "}
                        <a href={`mailto:${link.guardian.email}`} dir="ltr" className="font-semibold hover:text-teal-800">{link.guardian.email}</a>
                      </>
                    ) : null}
                    {link.guardian.occupation ? ` · ${link.guardian.occupation}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Origin application */}
        {student.application ? (
          <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
            <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{p.originApplication}</h2>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <DetailRow label={dict.applications.inbox.numberColumn}>
                <Link href={`/${lang}/admin/applications/${student.application.id}`} dir="ltr" className="font-mono text-teal-800 hover:underline dark:text-teal-200">
                  {student.application.applicationNumber}
                </Link>
              </DetailRow>
              <DetailRow label={dict.applications.inbox.statusColumn}>
                {dict.applications.inbox.statusLabels[student.application.status]}
              </DetailRow>
              <DetailRow label={dict.applications.inbox.gradeColumn}>
                {lang === "ar" ? student.application.desiredGrade.nameAr : student.application.desiredGrade.nameEn}
              </DetailRow>
              <DetailRow label={dict.applications.inbox.yearLabel}>{student.application.academicYear.name}</DetailRow>
            </dl>
            {student.application.documents.length > 0 ? (
              <div className="mt-6">
                <h3 className="mb-3 font-extrabold text-stone-900 dark:text-white">{p.admissionDocumentsTitle}</h3>
                {docList(student.application.documents)}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Documents */}
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{p.documentsTitle}</h2>
          <div className="mt-4">{docList(student.documents)}</div>
        </section>

        {/* Audit */}
        <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-2 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{p.auditTitle}</h2>
            <Link href={`/${lang}/admin/audit-logs?entity=Student`} className="font-bold text-teal-800 hover:text-amber-600 dark:text-teal-200">
              {dict.nav.auditLog}
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p className="mt-4 text-stone-500 dark:text-stone-400">{p.auditEmpty}</p>
          ) : (
            <ol className="mt-5 space-y-4">
              {auditLogs.map((log) => (
                <li key={log.id} className="rounded-2xl bg-[#faf9f6] p-4 dark:bg-stone-800/60">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-extrabold text-white">{log.action.replaceAll("_", " ")}</span>
                    <span className="font-bold text-stone-800 dark:text-stone-100">
                      {log.actor?.fullName ?? dict.auditLog.system}
                    </span>
                    <time className="text-sm text-stone-500 dark:text-stone-400" dateTime={log.createdAt.toISOString()}>
                      {formatDate(log.createdAt, lang as Locale)}
                    </time>
                  </div>
                  {log.oldValues || log.newValues ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-bold text-teal-800 dark:text-teal-200">
                        {dict.auditLog.detailsColumn}
                      </summary>
                      <pre dir="ltr" className="mt-2 overflow-x-auto rounded-xl bg-stone-900 p-3 text-left text-xs text-stone-100">
                        {JSON.stringify({ before: log.oldValues ?? null, after: log.newValues ?? null }, null, 2)}
                      </pre>
                    </details>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
