"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ClassOption, GuardianOption } from "@/lib/students";
import {
  STUDENT_STATUSES,
  guardianLinkSchema,
  studentFormSchema,
  type GuardianLinkInput,
  type GuardianRelationshipValue,
} from "@/lib/validation/student";
import { createStudent, updateStudent } from "@/app/[lang]/admin/students/actions";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface StudentInitialData {
  id: string;
  studentCode: string;
  fullNameEn: string;
  fullNameAr: string;
  dateOfBirth: string;
  gender: string;
  status: string;
  email: string;
  phone: string;
  address: string;
  classId: string;
  guardianLinks: Array<{
    guardianId: string;
    relationship: GuardianRelationshipValue;
    isPrimary: boolean;
  }>;
}

interface GuardianRow {
  id: string;
  mode: "existing" | "new";
  guardianId: string;
  fullNameEn: string;
  fullNameAr: string;
  phone: string;
  email: string;
  relationship: GuardianRelationshipValue;
  isPrimary: boolean;
}

function emptyRow(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: crypto.randomUUID(),
    mode: "existing",
    guardianId: "",
    fullNameEn: "",
    fullNameAr: "",
    phone: "",
    email: "",
    relationship: "GUARDIAN",
    isPrimary: false,
    ...overrides,
  };
}

export function StudentForm({
  lang,
  dict,
  mode,
  classes,
  guardians,
  suggestedCode,
  initial,
}: {
  lang: Locale;
  dict: Dictionary;
  mode: "create" | "edit";
  classes: ClassOption[];
  guardians: GuardianOption[];
  suggestedCode?: string;
  initial?: StudentInitialData;
}) {
  const router = useRouter();
  const f = dict.students.form;
  const moduleDict = dict.students.module;

  const [values, setValues] = useState({
    studentCode: initial?.studentCode ?? "",
    fullNameEn: initial?.fullNameEn ?? "",
    fullNameAr: initial?.fullNameAr ?? "",
    dateOfBirth: initial?.dateOfBirth ?? "",
    gender: initial?.gender ?? "",
    status: initial?.status ?? "ACTIVE",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    classId: initial?.classId ?? "",
  });

  const [rows, setRows] = useState<GuardianRow[]>(() =>
    initial && initial.guardianLinks.length > 0
      ? initial.guardianLinks.map((link, i) =>
          emptyRow({
            guardianId: link.guardianId,
            relationship: link.relationship,
            isPrimary: link.isPrimary || i === 0,
          }),
        )
      : [emptyRow({ isPrimary: true })],
  );

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const inputClass = (invalid = false) =>
    cn(
      "mt-1.5 block min-h-12 w-full rounded-2xl border bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:bg-stone-900 dark:text-white",
      invalid
        ? "border-red-400 focus:border-red-500"
        : "border-stone-300 focus:border-teal-600 dark:border-stone-700",
    );
  const labelClass = "font-bold text-stone-800 dark:text-stone-100";

  function setValue<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function updateRow(id: string, patch: Partial<GuardianRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function handleSubmit() {
    setError(null);
    const studentParsed = studentFormSchema.safeParse(values);
    if (!studentParsed.success) {
      setError(f.validationError);
      return;
    }

    const links: GuardianLinkInput[] = [];
    for (const row of rows) {
      const touched =
        row.mode === "existing"
          ? row.guardianId !== ""
          : [row.fullNameEn, row.fullNameAr, row.phone, row.email].some((v) => v.trim() !== "");
      if (!touched) continue;
      const candidate =
        row.mode === "existing"
          ? { mode: "existing" as const, guardianId: row.guardianId, relationship: row.relationship, isPrimary: row.isPrimary }
          : {
              mode: "new" as const,
              fullNameEn: row.fullNameEn,
              fullNameAr: row.fullNameAr,
              phone: row.phone,
              email: row.email,
              relationship: row.relationship,
              isPrimary: row.isPrimary,
            };
      const parsedLink = guardianLinkSchema.safeParse(candidate);
      if (!parsedLink.success) {
        setError(f.guardianRequiredError);
        return;
      }
      links.push(parsedLink.data);
    }

    const fd = new FormData();
    fd.set("studentCode", values.studentCode.trim());
    fd.set("fullNameEn", values.fullNameEn);
    fd.set("fullNameAr", values.fullNameAr);
    fd.set("dateOfBirth", values.dateOfBirth);
    fd.set("gender", values.gender);
    fd.set("status", values.status);
    fd.set("email", values.email);
    fd.set("phone", values.phone);
    fd.set("address", values.address);
    fd.set("classId", values.classId);
    fd.set("guardianLinks", JSON.stringify(links));

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createStudent(lang, fd)
          : await updateStudent(lang, initial!.id, fd);
      if (result.status === "success") {
        router.push(`/${lang}/admin/students/${result.studentId}`);
        router.refresh();
        return;
      }
      setError(
        result.code === "code-taken"
          ? f.codeTakenError
          : result.code === "validation"
            ? f.validationError
            : f.serverError,
      );
    });
  }

  const classLabel = (c: ClassOption) =>
    `${lang === "ar" ? c.gradeNameAr : c.gradeNameEn} · ${c.name} · ${c.yearName}${c.room ? ` · ${c.room}` : ""}`;
  const guardianLabel = (g: GuardianOption) =>
    `${lang === "ar" ? g.fullNameAr : g.fullNameEn} — ${g.phone}`;

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="studentCode" className={labelClass}>{f.codeLabel}</label>
          <input
            id="studentCode"
            value={values.studentCode}
            onChange={(e) => setValue("studentCode", e.target.value)}
            placeholder={suggestedCode}
            dir="ltr"
            className={inputClass()}
          />
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {f.codeHint} {suggestedCode ? `(${suggestedCode})` : ""}
          </p>
        </div>
        <div>
          <label htmlFor="status" className={labelClass}>{f.statusLabel}</label>
          <select id="status" value={values.status} onChange={(e) => setValue("status", e.target.value)} className={inputClass()}>
            {STUDENT_STATUSES.map((status) => (
              <option key={status} value={status}>{moduleDict.statusLabels[status]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="fullNameAr" className={labelClass}>{f.fullNameArLabel}</label>
          <input id="fullNameAr" value={values.fullNameAr} onChange={(e) => setValue("fullNameAr", e.target.value)} className={inputClass(Boolean(error))} />
        </div>
        <div>
          <label htmlFor="fullNameEn" className={labelClass}>{f.fullNameEnLabel}</label>
          <input id="fullNameEn" value={values.fullNameEn} onChange={(e) => setValue("fullNameEn", e.target.value)} dir="ltr" className={inputClass(Boolean(error))} />
        </div>
        <div>
          <label htmlFor="dateOfBirth" className={labelClass}>{f.dobLabel}</label>
          <input id="dateOfBirth" type="date" value={values.dateOfBirth} onChange={(e) => setValue("dateOfBirth", e.target.value)} dir="ltr" className={inputClass(Boolean(error))} />
        </div>
        <div>
          <label htmlFor="gender" className={labelClass}>{f.genderLabel}</label>
          <select id="gender" value={values.gender} onChange={(e) => setValue("gender", e.target.value)} className={inputClass(Boolean(error))}>
            <option value="" disabled>—</option>
            <option value="MALE">{moduleDict.genderLabels.MALE}</option>
            <option value="FEMALE">{moduleDict.genderLabels.FEMALE}</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="classId" className={labelClass}>{f.classLabel}</label>
          <select id="classId" value={values.classId} onChange={(e) => setValue("classId", e.target.value)} className={inputClass()}>
            <option value="">{f.classNone}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{classLabel(c)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="email" className={labelClass}>{f.emailLabel}</label>
          <input id="email" type="email" value={values.email} onChange={(e) => setValue("email", e.target.value)} dir="ltr" className={inputClass()} />
        </div>
        <div>
          <label htmlFor="phone" className={labelClass}>{f.phoneLabel}</label>
          <input id="phone" type="tel" value={values.phone} onChange={(e) => setValue("phone", e.target.value)} dir="ltr" className={inputClass()} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address" className={labelClass}>{f.addressLabel}</label>
          <input id="address" value={values.address} onChange={(e) => setValue("address", e.target.value)} className={inputClass()} />
        </div>
      </div>

      {/* Guardians */}
      <div className="mt-10">
        <h3 className="text-xl font-extrabold text-stone-900 dark:text-white">{f.guardiansTitle}</h3>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{f.guardiansHint}</p>

        <div className="mt-5 space-y-4">
          {rows.map((row) => (
            <div key={row.id} className="rounded-3xl border border-stone-200 bg-[#faf9f6] p-5 dark:border-stone-800 dark:bg-stone-900/60">
              <div className="flex flex-wrap items-center gap-2">
                {(["existing", "new"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={row.mode === m}
                    onClick={() => updateRow(row.id, { mode: m })}
                    className={cn(
                      "min-h-10 rounded-full px-4 py-2 text-sm font-bold transition-colors",
                      row.mode === m
                        ? "bg-teal-700 text-white"
                        : "border border-stone-300 text-stone-600 hover:border-teal-600 dark:border-stone-700 dark:text-stone-300",
                    )}
                  >
                    {m === "existing" ? f.guardianExisting : f.guardianNew}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                  className="ms-auto inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  <Icon name="close" className="h-4 w-4" />
                  {f.removeGuardian}
                </button>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {row.mode === "existing" ? (
                  <div className="sm:col-span-2">
                    <label htmlFor={`guardian-${row.id}`} className={labelClass}>{f.guardianExisting}</label>
                    <select
                      id={`guardian-${row.id}`}
                      value={row.guardianId}
                      onChange={(e) => updateRow(row.id, { guardianId: e.target.value })}
                      className={inputClass()}
                    >
                      <option value="">{f.selectGuardian}</option>
                      {guardians.map((g) => (
                        <option key={g.id} value={g.id}>{guardianLabel(g)}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <>
                    <div>
                      <label htmlFor={`gname-ar-${row.id}`} className={labelClass}>{f.guardianNameArLabel}</label>
                      <input id={`gname-ar-${row.id}`} value={row.fullNameAr} onChange={(e) => updateRow(row.id, { fullNameAr: e.target.value })} className={inputClass()} />
                    </div>
                    <div>
                      <label htmlFor={`gname-en-${row.id}`} className={labelClass}>{f.guardianNameEnLabel}</label>
                      <input id={`gname-en-${row.id}`} value={row.fullNameEn} onChange={(e) => updateRow(row.id, { fullNameEn: e.target.value })} dir="ltr" className={inputClass()} />
                    </div>
                    <div>
                      <label htmlFor={`gphone-${row.id}`} className={labelClass}>{f.guardianPhoneLabel}</label>
                      <input id={`gphone-${row.id}`} type="tel" value={row.phone} onChange={(e) => updateRow(row.id, { phone: e.target.value })} dir="ltr" className={inputClass()} />
                    </div>
                    <div>
                      <label htmlFor={`gemail-${row.id}`} className={labelClass}>{f.guardianEmailLabel}</label>
                      <input id={`gemail-${row.id}`} type="email" value={row.email} onChange={(e) => updateRow(row.id, { email: e.target.value })} dir="ltr" className={inputClass()} />
                    </div>
                  </>
                )}
                <div>
                  <label htmlFor={`rel-${row.id}`} className={labelClass}>{f.relationshipLabel}</label>
                  <select
                    id={`rel-${row.id}`}
                    value={row.relationship}
                    onChange={(e) => updateRow(row.id, { relationship: e.target.value as GuardianRelationshipValue })}
                    className={inputClass()}
                  >
                    {(["FATHER", "MOTHER", "GUARDIAN", "OTHER"] as const).map((rel) => (
                      <option key={rel} value={rel}>{moduleDict.relationshipLabels[rel]}</option>
                    ))}
                  </select>
                </div>
                <label className="flex items-end gap-2.5 pb-3 font-bold text-stone-800 dark:text-stone-100">
                  <input
                    type="checkbox"
                    checked={row.isPrimary}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, isPrimary: e.target.checked } : e.target.checked ? { ...r, isPrimary: false } : r,
                        ),
                      )
                    }
                    className="h-5 w-5 accent-teal-700"
                  />
                  {f.primaryLabel}
                </label>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, emptyRow()])}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-dashed border-teal-700/40 px-5 py-2.5 font-bold text-teal-800 transition-colors hover:border-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-950/40"
        >
          <Icon name="plus" className="h-5 w-5" />
          {f.addGuardian}
        </button>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={pending}
          aria-busy={pending}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-8 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? f.saving : mode === "create" ? f.submitCreate : f.submitUpdate}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex min-h-12 items-center rounded-full border-2 border-stone-300 px-6 py-3 font-bold text-stone-700 transition-colors hover:border-teal-700 dark:border-stone-600 dark:text-stone-200"
        >
          {f.cancel}
        </button>
      </div>
    </div>
  );
}
