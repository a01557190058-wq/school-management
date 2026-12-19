import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { ConvertForm, UpdateStatusForm } from "@/components/students/ApplicationActions";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

// Detail-by-id pages are inherently dynamic (DB lookup by id): allow blocking renders.
export const instant = false;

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

export default async function ApplicationDetailPage({ params }: PageProps<"/[lang]/admin/applications/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const inbox = dict.applications.inbox;
  const currentUser = await getCurrentUser();
  const canReview = hasPermission(currentUser, "applications:review");
  const canConvert = hasPermission(currentUser, "applications:convert");

  let application: Awaited<ReturnType<typeof prisma.application.findUnique>> & {
    desiredGrade: { nameEn: string; nameAr: string };
    academicYear: { name: string };
    guardian: { fullNameEn: string; fullNameAr: string; phone: string; email: string | null } | null;
    documents: Array<{ id: string; fileName: string; type: string; createdAt: Date }>;
    resultingStudent: { id: string; studentCode: string } | null;
  } | null = null;
  let convertClasses: Array<{
    id: string;
    name: string;
    room: string | null;
    gradeId: string;
    gradeLevel: number;
    gradeNameEn: string;
    gradeNameAr: string;
    yearName: string;
  }> = [];
  let dbError = false;

  try {
    application = await prisma.application.findUnique({
      where: { id },
      include: {
        desiredGrade: true,
        academicYear: true,
        guardian: { select: { fullNameEn: true, fullNameAr: true, phone: true, email: true } },
        documents: { orderBy: { createdAt: "desc" } },
        resultingStudent: { select: { id: true, studentCode: true } },
      },
    });

    if (application) {
      const classes = await prisma.class.findMany({
        where: { gradeId: application.desiredGradeId, academicYearId: application.academicYearId },
        include: { grade: true, academicYear: true },
        orderBy: { name: "asc" },
      });
      convertClasses = classes.map((c) => ({
        id: c.id,
        name: c.name,
        room: c.room,
        gradeId: c.gradeId,
        gradeLevel: c.grade.level,
        gradeNameEn: c.grade.nameEn,
        gradeNameAr: c.grade.nameAr,
        yearName: c.academicYear.name,
      }));
    }
  } catch {
    dbError = true;
  }

  if (!dbError && !application) notFound();

  const cardClass =
    "rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900";

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href={`/${lang}/admin/applications`}
        className="inline-flex items-center gap-1.5 font-bold text-teal-800 transition-colors hover:text-amber-600 dark:text-teal-200 dark:hover:text-amber-300"
      >
        <Icon name="arrow" className="h-4 w-4 rotate-180" />
        {inbox.backToList}
      </Link>

      {dbError || !application ? (
        <div className="mt-6 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h1 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{inbox.dbUnavailableTitle}</h1>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{inbox.dbUnavailableBody}</p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-700 to-teal-900 text-white shadow-lg shadow-teal-900/20">
              <Icon name="file" className="h-8 w-8" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl dark:text-white">
                {lang === "ar" ? application.applicantFullNameAr : application.applicantFullNameEn}
              </h1>
              <p className="text-stone-500 dark:text-stone-400">
                {lang === "ar" ? application.applicantFullNameEn : application.applicantFullNameAr}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span dir="ltr" className="rounded-full bg-stone-100 px-3 py-1 font-mono text-sm font-bold text-teal-800 dark:bg-stone-800 dark:text-teal-200">
                  {application.applicationNumber}
                </span>
                <span className={cn("rounded-full px-3 py-1 text-sm font-extrabold", STATUS_BADGE[application.status])}>
                  {inbox.statusLabels[application.status]}
                </span>
                {application.resultingStudent ? (
                  <span dir="ltr" className="rounded-full bg-teal-50 px-3 py-1 font-mono text-sm font-bold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                    {application.resultingStudent.studentCode}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className={cardClass}>
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{inbox.applicantTitle}</h2>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <DetailRow label={inbox.dobLabel}>{formatDate(application.dateOfBirth, lang as Locale)}</DetailRow>
                <DetailRow label={inbox.genderLabel}>
                  {dict.students.module.genderLabels[application.gender]}
                </DetailRow>
                <DetailRow label={inbox.gradeColumn}>
                  {lang === "ar" ? application.desiredGrade.nameAr : application.desiredGrade.nameEn}
                </DetailRow>
                <DetailRow label={inbox.yearLabel}>{application.academicYear.name}</DetailRow>
                {application.previousSchool ? (
                  <DetailRow label={inbox.previousSchoolLabel}>{application.previousSchool}</DetailRow>
                ) : null}
                <DetailRow label={inbox.submittedLabel}>{formatDate(application.submittedAt, lang as Locale)}</DetailRow>
                {application.reviewedAt ? (
                  <DetailRow label={inbox.reviewedLabel}>{formatDate(application.reviewedAt, lang as Locale)}</DetailRow>
                ) : null}
                {application.decisionNotes ? (
                  <div className="sm:col-span-2">
                    <DetailRow label={inbox.decisionNotesLabel}>{application.decisionNotes}</DetailRow>
                  </div>
                ) : null}
              </dl>

              <h3 className="mt-7 font-extrabold text-stone-900 dark:text-white">{inbox.guardianTitle}</h3>
              {application.guardian ? (
                <div className="mt-3 rounded-2xl bg-[#faf9f6] p-4 dark:bg-stone-800/60">
                  <p className="font-extrabold text-stone-900 dark:text-white">
                    {lang === "ar" ? application.guardian.fullNameAr : application.guardian.fullNameEn}
                  </p>
                  <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                    <a href={`tel:${application.guardian.phone}`} dir="ltr" className="font-semibold hover:text-teal-800">{application.guardian.phone}</a>
                    {application.guardian.email ? (
                      <>
                        {" · "}
                        <a href={`mailto:${application.guardian.email}`} dir="ltr" className="font-semibold hover:text-teal-800">{application.guardian.email}</a>
                      </>
                    ) : null}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-stone-500 dark:text-stone-400">{inbox.noGuardian}</p>
              )}
            </section>

            <div className="space-y-6">
              <section className={cn(cardClass, "scroll-mt-28")} id="convert">
                <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
                  <Icon name="cap" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
                  {inbox.convertCta}
                </h2>
                {application.resultingStudent || (application.status === "ACCEPTED" && canConvert) ? (
                  <>
                    <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">{inbox.convertHint}</p>
                    <div className="mt-4">
                      <ConvertForm
                        lang={lang}
                        dict={dict}
                        applicationId={application.id}
                        classes={convertClasses}
                        convertedStudentId={application.resultingStudent?.id ?? null}
                      />
                    </div>
                  </>
                ) : application.status === "ACCEPTED" ? (
                  <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    {inbox.readOnlyHint}
                  </p>
                ) : (
                  <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    {inbox.notAcceptedHint}
                  </p>
                )}
              </section>

              <section className={cardClass}>
                <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{inbox.updateStatusTitle}</h2>
                {!canReview ? (
                  <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                    {inbox.readOnlyHint}
                  </p>
                ) : null}
                <div className="mt-5">
                  <UpdateStatusForm
                    lang={lang}
                    dict={dict}
                    applicationId={application.id}
                    currentStatus={application.status}
                    decisionNotes={application.decisionNotes}
                    disabled={Boolean(application.resultingStudent) || !canReview}
                  />
                </div>
              </section>
            </div>

            <section className={cn(cardClass, "lg:col-span-2")}>
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{inbox.documentsTitle}</h2>
              {application.documents.length === 0 ? (
                <p className="mt-4 text-stone-500 dark:text-stone-400">{inbox.noDocuments}</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {application.documents.map((doc) => (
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
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
