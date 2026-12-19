"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ClassOption } from "@/lib/students";
import { convertApplicationToStudent, updateApplicationStatus } from "@/app/[lang]/admin/applications/actions";
import { Icon } from "@/components/ui/icons";

const MANUAL_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "REJECTED", "WAITLISTED", "WITHDRAWN"] as const;

export function UpdateStatusForm({
  lang,
  dict,
  applicationId,
  currentStatus,
  decisionNotes,
  disabled = false,
}: {
  lang: Locale;
  dict: Dictionary;
  applicationId: string;
  currentStatus: string;
  decisionNotes: string | null;
  disabled?: boolean;
}) {
  const router = useRouter();
  const inbox = dict.applications.inbox;
  const [status, setStatus] = useState(currentStatus);
  const [notes, setNotes] = useState(decisionNotes ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const inputClass =
    "mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("status", status);
        fd.set("decisionNotes", notes);
        startTransition(async () => {
          const result = await updateApplicationStatus(lang, applicationId, fd);
          if (result.status === "success") {
            setMessage(inbox.statusSaved);
            router.refresh();
          } else {
            setMessage(result.code === "validation" ? inbox.validationError : inbox.serverError);
          }
        });
      }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="app-status" className="font-bold text-stone-800 dark:text-stone-100">
          {inbox.statusLabel}
        </label>
        <select
          id="app-status"
          value={status}
          disabled={disabled}
          onChange={(e) => setStatus(e.target.value)}
          className={inputClass}
        >
          {MANUAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {inbox.statusLabels[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="decision-notes" className="font-bold text-stone-800 dark:text-stone-100">
          {inbox.decisionNotesLabel}
        </label>
        <textarea
          id="decision-notes"
          value={notes}
          disabled={disabled}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={inbox.decisionNotesPlaceholder}
          rows={3}
          className={inputClass}
        />
      </div>
      <button
        type="submit"
        disabled={disabled || pending}
        aria-busy={pending}
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-6 py-3 font-bold text-white shadow-md shadow-teal-900/20 transition-all duration-300 hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? inbox.saving : inbox.saveStatus}
      </button>
      {message ? (
        <p role="status" className="text-sm font-bold text-teal-800 dark:text-teal-200">
          {message}
        </p>
      ) : null}
    </form>
  );
}

export function ConvertForm({
  lang,
  dict,
  applicationId,
  classes,
  convertedStudentId,
}: {
  lang: Locale;
  dict: Dictionary;
  applicationId: string;
  classes: ClassOption[];
  convertedStudentId: string | null;
}) {
  const router = useRouter();
  const inbox = dict.applications.inbox;
  const [classId, setClassId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (convertedStudentId) {
    return (
      <div className="rounded-2xl bg-teal-50 p-5 dark:bg-teal-950/40">
        <p className="font-bold text-teal-900 dark:text-teal-100">{inbox.alreadyConverted}</p>
        <Link
          href={`/${lang}/admin/students/${convertedStudentId}`}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 font-bold text-white transition-colors hover:bg-teal-600"
        >
          {inbox.viewStudent}
          <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const classLabel = (c: ClassOption) =>
    `${lang === "ar" ? c.gradeNameAr : c.gradeNameEn} · ${c.name} · ${c.yearName}${c.room ? ` · ${c.room}` : ""}`;

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      ) : null}
      <label htmlFor="convert-class" className="font-bold text-stone-800 dark:text-stone-100">
        {inbox.convertClassLabel}
      </label>
      <select
        id="convert-class"
        value={classId}
        onChange={(e) => setClassId(e.target.value)}
        className="mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white"
      >
        <option value="">{inbox.convertClassNone}</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {classLabel(c)}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await convertApplicationToStudent(lang, applicationId, classId || null);
            if (result.status === "success") {
              router.push(`/${lang}/admin/students/${result.studentId}`);
              router.refresh();
              return;
            }
            setError(
              result.code === "not-accepted"
                ? inbox.notAcceptedHint
                : result.code === "validation"
                  ? inbox.validationError
                  : inbox.serverError,
            );
          })
        }
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-6 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        <Icon name="cap" className="h-5 w-5" />
        {pending ? inbox.converting : inbox.convertCta}
      </button>
    </div>
  );
}
