import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { Icon } from "@/components/ui/icons";
import { ImportForm } from "@/components/students/ImportForm";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";

export const instant = false;

export default async function ImportStudentsPage({ params }: PageProps<"/[lang]/admin/students/import">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const imp = dict.students.import;
  const currentUser = await getCurrentUser();
  if (!hasPermission(currentUser, "students:import")) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <ForbiddenPanel
          title={dict.admin.forbidden.title}
          body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[currentUser?.role ?? "GUARDIAN"])}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href={`/${lang}/admin/students`}
        className="inline-flex items-center gap-1.5 font-bold text-teal-800 transition-colors hover:text-amber-600 dark:text-teal-200 dark:hover:text-amber-300"
      >
        <Icon name="arrow" className="h-4 w-4 rotate-180" />
        {imp.backToStudents}
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
        {imp.title}
      </h1>
      <p className="mt-2 max-w-2xl leading-relaxed text-stone-600 dark:text-stone-300">{imp.subtitle}</p>

      <div className="mt-8 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
        <ImportForm lang={lang} dict={dict} />
      </div>

      <div className="mt-8 rounded-[2rem] border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
          <Icon name="file" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
          {imp.notesTitle}
        </h2>
        <ul className="mt-4 space-y-2.5">
          {imp.notes.map((note) => (
            <li key={note} className="flex items-start gap-2.5 leading-relaxed text-stone-700 dark:text-stone-200">
              <span className="mt-0.5 shrink-0 text-teal-600 dark:text-teal-400">
                <Icon name="check" className="h-5 w-5" />
              </span>
              {note}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-1.5" dir="ltr">
          {dict.students.module.exportColumns.map((column) => (
            <span key={column} className="rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {column}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
