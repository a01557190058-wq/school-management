import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getStudentFormOptions, getStudentProfile } from "@/lib/students";
import { StudentForm, type StudentInitialData } from "@/components/students/StudentForm";

export const instant = false;

export default async function EditStudentPage({ params }: PageProps<"/[lang]/admin/students/[id]/edit">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  let student: Awaited<ReturnType<typeof getStudentProfile>> = null;
  let options: Awaited<ReturnType<typeof getStudentFormOptions>> | null = null;
  let dbError = false;
  try {
    [student, options] = await Promise.all([getStudentProfile(id), getStudentFormOptions()]);
  } catch {
    dbError = true;
  }

  if (!dbError && !student) notFound();

  const initial: StudentInitialData | null = student
    ? {
        id: student.id,
        studentCode: student.studentCode,
        fullNameEn: student.fullNameEn,
        fullNameAr: student.fullNameAr,
        dateOfBirth: student.dateOfBirth.toISOString().slice(0, 10),
        gender: student.gender,
        status: student.status,
        email: student.email ?? "",
        phone: student.phone ?? "",
        address: student.address ?? "",
        classId: student.classId ?? "",
        guardianLinks: student.guardianLinks.map((link) => ({
          guardianId: link.guardianId,
          relationship: link.relationship,
          isPrimary: link.isPrimary,
        })),
      }
    : null;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
        {dict.students.form.titleEdit}
      </h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">{dict.students.form.subtitleEdit}</p>

      {initial && options ? (
        <div className="mt-8 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
          <StudentForm
            lang={lang}
            dict={dict}
            mode="edit"
            classes={options.classes}
            guardians={options.guardians}
            initial={initial}
          />
        </div>
      ) : (
        <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{dict.students.module.dbUnavailableTitle}</h2>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{dict.students.module.dbUnavailableBody}</p>
        </div>
      )}
    </div>
  );
}
