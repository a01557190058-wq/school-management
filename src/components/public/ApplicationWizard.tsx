"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY } from "@/lib/site";
import {
  DOCUMENT_TYPES,
  MAX_DOCUMENTS,
  guardianInfoSchema,
  studentInfoSchema,
  validateDocumentFile,
  type DocumentTypeValue,
} from "@/lib/validation/application";
import { submitApplication, type ApplyFormState } from "@/app/[lang]/apply/actions";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface Values {
  studentName: string;
  dateOfBirth: string;
  gender: string;
  gradeLevel: string;
  previousSchool: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  notes: string;
}

interface SelectedFile {
  id: string;
  file: File;
  type: DocumentTypeValue;
}

const DOC_TYPE_KEYS: Array<keyof Dictionary["apply"]["wizard"]["docTypes"]> = [
  "birthCertificate",
  "nationalId",
  "photo",
  "transcript",
  "medicalRecord",
  "other",
];

export function ApplicationWizard({
  lang,
  dict,
  defaultGradeLevel,
}: {
  lang: Locale;
  dict: Dictionary;
  defaultGradeLevel?: number;
}) {
  const router = useRouter();
  const { form, wizard } = dict.apply;
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({
    studentName: "",
    dateOfBirth: "",
    gender: "",
    gradeLevel: defaultGradeLevel ? String(defaultGradeLevel) : "",
    previousSchool: "",
    guardianName: "",
    guardianPhone: "",
    guardianEmail: "",
    notes: "",
  });
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stepTitles = [wizard.studentTitle, wizard.guardianTitle, wizard.documentsTitle];
  const progress = ((step + 1) / stepTitles.length) * 100;

  const inputClass = (invalid = false) =>
    cn(
      "mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:bg-stone-900 dark:text-white",
      invalid
        ? "border-red-400 focus:border-red-500"
        : "border-stone-300 focus:border-teal-600 dark:border-stone-700",
    );
  const labelClass = "font-bold text-stone-800 dark:text-stone-100";

  function setValue<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function validateStep(current: number): boolean {
    const student = studentInfoSchema.safeParse(values);
    if (current === 0) {
      if (!student.success) {
        setFieldError(form.validationError);
        return false;
      }
    }
    if (current === 1) {
      if (!student.success) {
        setFieldError(form.validationError);
        setStep(0);
        return false;
      }
      const guardian = guardianInfoSchema.safeParse(values);
      if (!guardian.success) {
        setFieldError(form.validationError);
        return false;
      }
    }
    setFieldError(null);
    return true;
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;

    if (files.length + picked.length > MAX_DOCUMENTS) {
      setFieldError(wizard.tooManyFiles);
      return;
    }
    for (const file of picked) {
      const problem = validateDocumentFile(file);
      if (problem === "too-large") {
        setFieldError(wizard.fileTooLarge.replace("{name}", file.name));
        return;
      }
      if (problem === "invalid-type") {
        setFieldError(wizard.invalidFileType.replace("{name}", file.name));
        return;
      }
    }
    setFieldError(null);
    setFiles((prev) => [
      ...prev,
      ...picked.map((file) => ({ id: crypto.randomUUID(), file, type: "BIRTH_CERTIFICATE" as DocumentTypeValue })),
    ]);
  }

  function handleSubmit() {
    if (!validateStep(1)) return;
    setServerError(null);

    const fd = new FormData();
    fd.set("studentName", values.studentName);
    fd.set("dateOfBirth", values.dateOfBirth);
    fd.set("gender", values.gender);
    fd.set("gradeLevel", values.gradeLevel);
    fd.set("previousSchool", values.previousSchool);
    fd.set("guardianName", values.guardianName);
    fd.set("guardianPhone", values.guardianPhone);
    fd.set("guardianEmail", values.guardianEmail);
    fd.set("notes", values.notes);
    fd.set("website", "");
    for (const selected of files) fd.append("documents", selected.file);
    fd.set("documentTypes", JSON.stringify(files.map((f) => f.type)));

    startTransition(async () => {
      const result: ApplyFormState = await submitApplication(lang, { status: "idle" }, fd);
      if (result.status === "success" && result.applicationNumber !== "—") {
        const params = new URLSearchParams({
          number: result.applicationNumber,
          phone: values.guardianPhone,
        });
        router.push(`/${lang}/apply/confirmation?${params.toString()}`);
        return;
      }
      if (result.status === "error" && result.code === "validation") {
        setFieldError(form.validationError);
        setStep(0);
        return;
      }
      if (result.status === "error" && result.code === "rate-limited") {
        setServerError(form.rateLimitedError);
        return;
      }
      if (result.status === "error" && result.code === "closed") {
        setServerError(form.closedError);
        return;
      }
      setServerError(
        form.serverError.replace("{phone}", SCHOOL_PHONE_DISPLAY).replace("{email}", SCHOOL_EMAIL),
      );
    });
  }

  return (
    <div>
      {/* Progress bar + step indicator */}
      <div>
        <ol className="flex items-center justify-between gap-2" aria-label={wizard.stepOf.replace("{current}", String(step + 1)).replace("{total}", String(stepTitles.length))}>
          {stepTitles.map((title, i) => {
            const state = i < step ? "done" : i === step ? "current" : "upcoming";
            return (
              <li key={title}>
                <button
                  type="button"
                  disabled={i >= step}
                  onClick={() => {
                    setFieldError(null);
                    setStep(i);
                  }}
                  aria-current={state === "current" ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-2 text-sm font-bold transition-colors sm:text-base",
                    state === "current" && "text-teal-900 dark:text-teal-100",
                    state === "done" && "text-teal-700 hover:text-teal-600 dark:text-teal-300",
                    state === "upcoming" && "cursor-default text-stone-400 dark:text-stone-500",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold transition-all",
                      state === "current" && "bg-teal-700 text-white shadow-md shadow-teal-700/30",
                      state === "done" && "bg-teal-600 text-white",
                      state === "upcoming" && "bg-stone-200 text-stone-500 dark:bg-stone-800 dark:text-stone-400",
                    )}
                  >
                    {state === "done" ? <Icon name="check" className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className="hidden sm:inline">{title}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={stepTitles.length}
          aria-valuenow={step + 1}
          aria-label={wizard.stepOf.replace("{current}", String(step + 1)).replace("{total}", String(stepTitles.length))}
          className="mt-4 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
        >
          <div
            className="h-full rounded-full bg-gradient-to-l from-amber-400 to-teal-600 transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-sm font-semibold text-stone-500 sm:hidden dark:text-stone-400">
          {wizard.stepOf.replace("{current}", String(step + 1)).replace("{total}", String(stepTitles.length))} · {stepTitles[step]}
        </p>
      </div>

      {fieldError ? (
        <p role="alert" className="mt-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {fieldError}
        </p>
      ) : null}
      {serverError ? (
        <p role="alert" className="mt-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {serverError}
        </p>
      ) : null}

      {/* Step 1 — student */}
      {step === 0 ? (
        <div className="mt-8">
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-white">{wizard.studentTitle}</h3>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="studentName" className={labelClass}>{form.studentNameLabel}</label>
              <input
                id="studentName"
                type="text"
                value={values.studentName}
                onChange={(e) => setValue("studentName", e.target.value)}
                placeholder={form.studentNamePlaceholder}
                autoComplete="name"
                className={inputClass(Boolean(fieldError))}
              />
            </div>
            <div>
              <label htmlFor="dateOfBirth" className={labelClass}>{form.dobLabel}</label>
              <input
                id="dateOfBirth"
                type="date"
                value={values.dateOfBirth}
                onChange={(e) => setValue("dateOfBirth", e.target.value)}
                dir="ltr"
                className={inputClass(Boolean(fieldError))}
              />
            </div>
            <div>
              <label htmlFor="gender" className={labelClass}>{form.genderLabel}</label>
              <select
                id="gender"
                value={values.gender}
                onChange={(e) => setValue("gender", e.target.value)}
                className={inputClass(Boolean(fieldError))}
              >
                <option value="" disabled>—</option>
                <option value="MALE">{form.genderMale}</option>
                <option value="FEMALE">{form.genderFemale}</option>
              </select>
            </div>
            <div>
              <label htmlFor="gradeLevel" className={labelClass}>{form.gradeLabel}</label>
              <select
                id="gradeLevel"
                value={values.gradeLevel}
                onChange={(e) => setValue("gradeLevel", e.target.value)}
                className={inputClass(Boolean(fieldError))}
              >
                <option value="" disabled>—</option>
                {form.gradeNames.map((name, i) => (
                  <option key={name} value={i + 1}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="previousSchool" className={labelClass}>{form.previousSchoolLabel}</label>
              <input
                id="previousSchool"
                type="text"
                value={values.previousSchool}
                onChange={(e) => setValue("previousSchool", e.target.value)}
                placeholder={form.previousSchoolPlaceholder}
                className={inputClass()}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Step 2 — guardian */}
      {step === 1 ? (
        <div className="mt-8">
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-white">{wizard.guardianTitle}</h3>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="guardianName" className={labelClass}>{form.guardianNameLabel}</label>
              <input
                id="guardianName"
                type="text"
                value={values.guardianName}
                onChange={(e) => setValue("guardianName", e.target.value)}
                placeholder={form.guardianNamePlaceholder}
                autoComplete="name"
                className={inputClass(Boolean(fieldError))}
              />
            </div>
            <div>
              <label htmlFor="guardianPhone" className={labelClass}>{form.guardianPhoneLabel}</label>
              <input
                id="guardianPhone"
                type="tel"
                value={values.guardianPhone}
                onChange={(e) => setValue("guardianPhone", e.target.value)}
                placeholder={form.guardianPhonePlaceholder}
                autoComplete="tel"
                dir="ltr"
                className={inputClass(Boolean(fieldError))}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="guardianEmail" className={labelClass}>{form.guardianEmailLabel}</label>
              <input
                id="guardianEmail"
                type="email"
                value={values.guardianEmail}
                onChange={(e) => setValue("guardianEmail", e.target.value)}
                placeholder={form.guardianEmailPlaceholder}
                autoComplete="email"
                dir="ltr"
                className={inputClass(Boolean(fieldError))}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="notes" className={labelClass}>{form.notesLabel}</label>
              <textarea
                id="notes"
                rows={4}
                value={values.notes}
                onChange={(e) => setValue("notes", e.target.value)}
                placeholder={form.notesPlaceholder}
                className={inputClass()}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Step 3 — documents */}
      {step === 2 ? (
        <div className="mt-8">
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-white">{wizard.documentsTitle}</h3>
          <p className="mt-2 leading-relaxed text-stone-600 dark:text-stone-300">{wizard.documentsHint}</p>

          <div className="mt-5 rounded-3xl border-2 border-dashed border-teal-700/30 bg-teal-50/60 p-6 text-center dark:border-teal-500/30 dark:bg-teal-950/20">
            <Icon name="upload" className="mx-auto h-10 w-10 text-teal-700 dark:text-teal-300" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-6 py-3 font-bold text-white shadow-md shadow-teal-900/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-teal-600"
            >
              <Icon name="file" className="h-5 w-5" />
              {wizard.addFiles}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFiles}
              className="sr-only"
              aria-label={wizard.addFiles}
            />
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
              {files.length > 0
                ? wizard.filesSelected.replace("{count}", String(files.length))
                : wizard.noFiles}
            </p>
          </div>

          {files.length > 0 ? (
            <ul className="mt-5 space-y-3">
              {files.map((selected) => (
                <li
                  key={selected.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900"
                >
                  <Icon name="file" className="h-6 w-6 shrink-0 text-teal-700 dark:text-teal-300" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-stone-800 dark:text-stone-100" title={selected.file.name}>
                      {selected.file.name}
                    </span>
                    <span className="text-sm text-stone-500 dark:text-stone-400">
                      {(selected.file.size / 1024).toFixed(0)} KB
                    </span>
                  </span>
                  <label className="sr-only" htmlFor={`type-${selected.id}`}>
                    {wizard.fileType}
                  </label>
                  <select
                    id={`type-${selected.id}`}
                    value={selected.type}
                    onChange={(e) =>
                      setFiles((prev) =>
                        prev.map((f) => (f.id === selected.id ? { ...f, type: e.target.value as DocumentTypeValue } : f)),
                      )
                    }
                    className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold dark:border-stone-700 dark:bg-stone-900"
                  >
                    {DOCUMENT_TYPES.map((type, i) => (
                      <option key={type} value={type}>
                        {wizard.docTypes[DOC_TYPE_KEYS[i] ?? "other"]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((f) => f.id !== selected.id))}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-bold text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
                  >
                    <Icon name="close" className="h-4 w-4" />
                    {wizard.removeFile}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* Navigation */}
      <div className="mt-10 flex flex-wrap items-center gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => {
              setFieldError(null);
              setStep((s) => s - 1);
            }}
            disabled={pending}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-stone-300 px-6 py-3 font-bold text-stone-700 transition-colors hover:border-teal-700 hover:text-teal-800 disabled:opacity-50 dark:border-stone-600 dark:text-stone-200 dark:hover:border-teal-300"
          >
            <Icon name="arrow" className="h-5 w-5 rotate-180" />
            {wizard.back}
          </button>
        ) : null}

        {step < stepTitles.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              if (validateStep(step)) setStep((s) => s + 1);
            }}
            className="ms-auto inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-8 py-3 font-bold text-white shadow-lg shadow-teal-900/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-teal-600"
          >
            {wizard.next}
            <Icon name="arrow" className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={pending}
            aria-busy={pending}
            className="ms-auto inline-flex min-h-13 items-center gap-2 rounded-full bg-amber-500 px-8 py-3.5 text-lg font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? form.submitting : form.submit}
            {!pending ? <Icon name="arrow" className="h-5 w-5" /> : null}
          </button>
        )}
      </div>
      <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">{form.privacyNote}</p>
    </div>
  );
}
