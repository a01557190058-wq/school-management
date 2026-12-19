"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ClassOption } from "@/lib/students";
import { assignStudentClass, restoreStudent, softDeleteStudent } from "@/app/[lang]/admin/students/actions";
import { Icon } from "@/components/ui/icons";

/** View / Edit / Soft-delete / Restore controls used in the list and profile. */
export function StudentRowActions({
  lang,
  dict,
  studentId,
  deleted,
  compact = false,
  canDelete = true,
}: {
  lang: Locale;
  dict: Dictionary;
  studentId: string;
  deleted: boolean;
  compact?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const m = dict.students.module;
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<unknown>) =>
    startTransition(async () => {
      await fn();
      setConfirming(false);
      router.refresh();
    });

  const linkClass =
    "inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold transition-colors";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        href={`/${lang}/admin/students/${studentId}`}
        className={`${linkClass} bg-teal-50 text-teal-800 hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-200`}
      >
        {m.view}
      </Link>
      {!deleted ? (
        <Link
          href={`/${lang}/admin/students/${studentId}/edit`}
          className={`${linkClass} bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200`}
        >
          {m.edit}
        </Link>
      ) : null}

      {deleted && canDelete ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => restoreStudent(studentId))}
          className={`${linkClass} bg-amber-100 text-amber-900 hover:bg-amber-200 disabled:opacity-50 dark:bg-amber-950/50 dark:text-amber-200`}
        >
          {m.restore}
        </button>
      ) : !canDelete ? null : confirming ? (
        <span className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => softDeleteStudent(studentId))}
            className={`${linkClass} bg-red-600 text-white hover:bg-red-500 disabled:opacity-50`}
          >
            {m.confirmDelete}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={`${linkClass} border border-stone-300 text-stone-600 dark:border-stone-600 dark:text-stone-300`}
          >
            {m.cancel}
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${linkClass} text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40`}
        >
          {m.deleteLabel}
        </button>
      )}
      {pending && compact ? <span className="sr-only">…</span> : null}
    </div>
  );
}

/** Quick class assignment widget on the profile page. */
export function ClassAssignForm({
  lang,
  dict,
  studentId,
  classes,
  currentClassId,
}: {
  lang: Locale;
  dict: Dictionary;
  studentId: string;
  classes: ClassOption[];
  currentClassId: string | null;
}) {
  const router = useRouter();
  const p = dict.students.profile;
  const [value, setValue] = useState(currentClassId ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const classLabel = (c: ClassOption) =>
    `${lang === "ar" ? c.gradeNameAr : c.gradeNameEn} · ${c.name} · ${c.yearName}${c.room ? ` · ${c.room}` : ""}`;

  return (
    <div>
      <label htmlFor="assign-class" className="font-bold text-stone-800 dark:text-stone-100">
        {p.classLabel}
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <select
          id="assign-class"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-12 flex-1 rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white"
        >
          <option value="">{dict.students.form.classNone}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {classLabel(c)}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await assignStudentClass(studentId, value || null);
              if (result.status === "success") {
                setMessage(p.assignmentSaved);
                router.refresh();
              } else {
                setMessage(dict.students.form.serverError);
              }
            })
          }
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-6 py-3 font-bold text-white shadow-md shadow-teal-900/20 transition-all duration-300 hover:bg-teal-600 disabled:opacity-60"
        >
          {pending ? p.assigning : p.saveAssignment}
          <Icon name="check" className="h-4 w-4" />
        </button>
      </div>
      {message ? (
        <p role="status" className="mt-3 text-sm font-bold text-teal-800 dark:text-teal-200">
          {message}
        </p>
      ) : null}
    </div>
  );
}
