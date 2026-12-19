"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { createGrade, updateGrade } from "@/app/[lang]/admin/grades/actions";
import { createClass, updateClass } from "@/app/[lang]/admin/classes/actions";
import { createYear, updateYear } from "@/app/[lang]/admin/years/actions";
import { createAnnouncement, updateAnnouncement } from "@/app/[lang]/admin/announcements/actions";
import { updateSchoolSettings } from "@/app/[lang]/admin/settings/actions";
import { cn } from "@/lib/utils";

const inputClass =
  "mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
const labelClass = "font-bold text-stone-800 dark:text-stone-100";
const primaryBtn =
  "inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-7 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60";

type SaveResult = { status: string; code?: string };

/** Two-step delete button shared by all management tables. */
export function DeleteEntityButton({
  dict,
  id,
  action,
  inUseError,
}: {
  dict: Dictionary;
  id: string;
  action: (id: string) => Promise<SaveResult>;
  inUseError?: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className="inline-flex min-h-9 items-center rounded-full px-3 py-1.5 text-sm font-bold text-red-700 transition-colors hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
      >
        {dict.admin.delete}
      </button>
    );
  }

  return (
    <span className="block min-w-44">
      <span className="block text-xs leading-relaxed text-stone-600 dark:text-stone-300">
        {dict.admin.deleteConfirmBody}
      </span>
      {error ? (
        <span role="alert" className="mt-1 block text-xs font-bold text-red-700 dark:text-red-300">
          {error}
        </span>
      ) : null}
      <span className="mt-1.5 flex gap-1.5">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await action(id);
              if (result.status === "success") {
                router.refresh();
                return;
              }
              setError(
                result.code === "in-use" && inUseError ? inUseError : dict.admin.serverError,
              );
            })
          }
          className="inline-flex min-h-9 items-center rounded-full bg-red-600 px-3 py-1.5 text-sm font-extrabold text-white hover:bg-red-500 disabled:opacity-60"
        >
          {dict.admin.delete}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="inline-flex min-h-9 items-center rounded-full border border-stone-300 px-3 py-1.5 text-sm font-bold text-stone-600 dark:border-stone-600 dark:text-stone-300"
        >
          {dict.admin.cancel}
        </button>
      </span>
    </span>
  );
}

function useSaveHandler(onSuccess: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<SaveResult>, dict: Dictionary) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.status === "success") {
        setError(null);
        onSuccess();
        return;
      }
      setError(result.code === "validation" ? dict.admin.validationError : dict.admin.serverError);
    });
  };
  return { error, pending, run, setError };
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
      {message}
    </p>
  );
}

/* ---------------- Grades ---------------- */

export interface GradeInitial {
  id: string;
  level: number;
  nameEn: string;
  nameAr: string;
  stage: string;
}

export function GradeForm({ lang, dict, initial }: { lang: Locale; dict: Dictionary; initial?: GradeInitial }) {
  const router = useRouter();
  const g = dict.admin.grades;
  const { error, pending, run } = useSaveHandler(() => {
    router.push(`/${lang}/admin/grades`);
    router.refresh();
  });
  const [level, setLevel] = useState(initial ? String(initial.level) : "");
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(initial?.nameAr ?? "");
  const [stage, setStage] = useState(initial?.stage ?? "ELEMENTARY");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("level", level);
        fd.set("nameEn", nameEn);
        fd.set("nameAr", nameAr);
        fd.set("stage", stage);
        run(() => (initial ? updateGrade(lang, initial.id, fd) : createGrade(lang, fd)), dict);
      }}
      className="space-y-5"
    >
      <ErrorBox message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="grade-level" className={labelClass}>{g.levelLabel} *</label>
          <input id="grade-level" type="number" min={1} max={12} required value={level} onChange={(e) => setLevel(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="grade-stage" className={labelClass}>{g.stageLabel}</label>
          <select id="grade-stage" value={stage} onChange={(e) => setStage(e.target.value)} className={inputClass}>
            {(["ELEMENTARY", "MIDDLE", "SECONDARY"] as const).map((s) => (
              <option key={s} value={s}>{g.stageLabels[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="grade-name-ar" className={labelClass}>{g.nameArLabel} *</label>
          <input id="grade-name-ar" required value={nameAr} onChange={(e) => setNameAr(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="grade-name-en" className={labelClass}>{g.nameEnLabel} *</label>
          <input id="grade-name-en" required value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" className={inputClass} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? dict.admin.saving : dict.admin.save}
      </button>
    </form>
  );
}

/* ---------------- Years ---------------- */

export interface YearInitial {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  status: string;
  isCurrent: boolean;
}

export function YearForm({ lang, dict, initial }: { lang: Locale; dict: Dictionary; initial?: YearInitial }) {
  const router = useRouter();
  const y = dict.admin.years;
  const { error, pending, run } = useSaveHandler(() => {
    router.push(`/${lang}/admin/years`);
    router.refresh();
  });
  const [name, setName] = useState(initial?.name ?? "");
  const [startsAt, setStartsAt] = useState(initial?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(initial?.endsAt ?? "");
  const [status, setStatus] = useState(initial?.status ?? "UPCOMING");
  const [isCurrent, setIsCurrent] = useState(initial?.isCurrent ?? false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("name", name);
        fd.set("startsAt", startsAt);
        fd.set("endsAt", endsAt);
        fd.set("status", status);
        if (isCurrent) fd.set("isCurrent", "on");
        run(() => (initial ? updateYear(lang, initial.id, fd) : createYear(lang, fd)), dict);
      }}
      className="space-y-5"
    >
      <ErrorBox message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="year-name" className={labelClass}>{y.nameLabel} *</label>
          <input id="year-name" required value={name} onChange={(e) => setName(e.target.value)} dir="ltr" placeholder="2027-2028" className={inputClass} />
        </div>
        <div>
          <label htmlFor="year-status" className={labelClass}>{y.statusLabel}</label>
          <select id="year-status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
            {(["UPCOMING", "ACTIVE", "COMPLETED"] as const).map((s) => (
              <option key={s} value={s}>{y.statusLabels[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="year-starts" className={labelClass}>{y.startsLabel} *</label>
          <input id="year-starts" type="date" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="year-ends" className={labelClass}>{y.endsLabel} *</label>
          <input id="year-ends" type="date" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <label className="flex items-center gap-2.5 font-bold text-stone-800 sm:col-span-2 dark:text-stone-100">
          <input type="checkbox" checked={isCurrent} onChange={(e) => setIsCurrent(e.target.checked)} className="h-5 w-5 accent-teal-700" />
          {y.currentLabel}
        </label>
      </div>
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? dict.admin.saving : dict.admin.save}
      </button>
    </form>
  );
}

/* ---------------- Classes ---------------- */

export interface ClassOptionRow { id: string; label: string }
export interface TeacherOptionRow { id: string; fullName: string; email: string }

export interface ClassInitial {
  id: string;
  name: string;
  gradeId: string;
  academicYearId: string;
  homeroomTeacherId: string | null;
  room: string | null;
  capacity: number;
}

export function ClassForm({
  lang,
  dict,
  grades,
  years,
  teachers,
  initial,
}: {
  lang: Locale;
  dict: Dictionary;
  grades: ClassOptionRow[];
  years: ClassOptionRow[];
  teachers: TeacherOptionRow[];
  initial?: ClassInitial;
}) {
  const router = useRouter();
  const c = dict.admin.classes;
  const { error, pending, run } = useSaveHandler(() => {
    router.push(`/${lang}/admin/classes`);
    router.refresh();
  });
  const [name, setName] = useState(initial?.name ?? "");
  const [gradeId, setGradeId] = useState(initial?.gradeId ?? "");
  const [academicYearId, setAcademicYearId] = useState(initial?.academicYearId ?? "");
  const [homeroomTeacherId, setHomeroomTeacherId] = useState(initial?.homeroomTeacherId ?? "");
  const [room, setRoom] = useState(initial?.room ?? "");
  const [capacity, setCapacity] = useState(initial ? String(initial.capacity) : "30");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("name", name);
        fd.set("gradeId", gradeId);
        fd.set("academicYearId", academicYearId);
        fd.set("homeroomTeacherId", homeroomTeacherId);
        fd.set("room", room);
        fd.set("capacity", capacity);
        run(() => (initial ? updateClass(lang, initial.id, fd) : createClass(lang, fd)), dict);
      }}
      className="space-y-5"
    >
      <ErrorBox message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="class-name" className={labelClass}>{c.nameLabel} *</label>
          <input id="class-name" required value={name} onChange={(e) => setName(e.target.value)} dir="ltr" placeholder="5-A" className={inputClass} />
        </div>
        <div>
          <label htmlFor="class-capacity" className={labelClass}>{c.capacityLabel} *</label>
          <input id="class-capacity" type="number" min={1} max={200} required value={capacity} onChange={(e) => setCapacity(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="class-grade" className={labelClass}>{c.gradeLabel} *</label>
          <select id="class-grade" required value={gradeId} onChange={(e) => setGradeId(e.target.value)} className={inputClass}>
            <option value="" disabled>—</option>
            {grades.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="class-year" className={labelClass}>{c.yearLabel} *</label>
          <select id="class-year" required value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} className={inputClass}>
            <option value="" disabled>—</option>
            {years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="class-teacher" className={labelClass}>{c.teacherLabel}</label>
          <select id="class-teacher" value={homeroomTeacherId} onChange={(e) => setHomeroomTeacherId(e.target.value)} className={inputClass}>
            <option value="">{c.teacherNone}</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName} — {t.email}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="class-room" className={labelClass}>{c.roomLabel}</label>
          <input id="class-room" value={room} onChange={(e) => setRoom(e.target.value)} dir="ltr" className={inputClass} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? dict.admin.saving : dict.admin.save}
      </button>
    </form>
  );
}

/* ---------------- Announcements ---------------- */

export interface AnnouncementInitial {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  audience: string;
  priority: string;
  isPinned: boolean;
  publishedAt: string;
  expiresAt: string;
  academicYearId: string | null;
  gradeId: string | null;
  classId: string | null;
}

export function AnnouncementForm({
  lang,
  dict,
  years,
  grades,
  classes,
  initial,
}: {
  lang: Locale;
  dict: Dictionary;
  years: ClassOptionRow[];
  grades: ClassOptionRow[];
  classes: ClassOptionRow[];
  initial?: AnnouncementInitial;
}) {
  const router = useRouter();
  const a = dict.admin.announcementsAdmin;
  const { error, pending, run } = useSaveHandler(() => {
    router.push(`/${lang}/admin/announcements`);
    router.refresh();
  });
  const [titleEn, setTitleEn] = useState(initial?.titleEn ?? "");
  const [titleAr, setTitleAr] = useState(initial?.titleAr ?? "");
  const [bodyEn, setBodyEn] = useState(initial?.bodyEn ?? "");
  const [bodyAr, setBodyAr] = useState(initial?.bodyAr ?? "");
  const [audience, setAudience] = useState(initial?.audience ?? "ALL");
  const [priority, setPriority] = useState(initial?.priority ?? "NORMAL");
  const [isPinned, setIsPinned] = useState(initial?.isPinned ?? false);
  const [publishedAt, setPublishedAt] = useState(initial?.publishedAt ?? "");
  const [expiresAt, setExpiresAt] = useState(initial?.expiresAt ?? "");
  const [academicYearId, setAcademicYearId] = useState(initial?.academicYearId ?? "");
  const [gradeId, setGradeId] = useState(initial?.gradeId ?? "");
  const [classId, setClassId] = useState(initial?.classId ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.set("titleEn", titleEn);
        fd.set("titleAr", titleAr);
        fd.set("bodyEn", bodyEn);
        fd.set("bodyAr", bodyAr);
        fd.set("audience", audience);
        fd.set("priority", priority);
        if (isPinned) fd.set("isPinned", "on");
        fd.set("publishedAt", publishedAt);
        fd.set("expiresAt", expiresAt);
        fd.set("academicYearId", academicYearId);
        fd.set("gradeId", gradeId);
        fd.set("classId", classId);
        run(
          () => (initial ? updateAnnouncement(lang, initial.id, fd) : createAnnouncement(lang, fd)),
          dict,
        );
      }}
      className="space-y-5"
    >
      <ErrorBox message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="ann-title-ar" className={labelClass}>{a.titleArLabel}</label>
          <input id="ann-title-ar" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-title-en" className={labelClass}>{a.titleEnLabel}</label>
          <input id="ann-title-en" required value={titleEn} onChange={(e) => setTitleEn(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-body-ar" className={labelClass}>{a.bodyArLabel}</label>
          <textarea id="ann-body-ar" required rows={5} value={bodyAr} onChange={(e) => setBodyAr(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-body-en" className={labelClass}>{a.bodyEnLabel}</label>
          <textarea id="ann-body-en" required rows={5} value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-audience" className={labelClass}>{a.audienceLabel}</label>
          <select id="ann-audience" value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass}>
            {(["ALL", "STUDENTS", "GUARDIANS", "TEACHERS", "ADMINS"] as const).map((v) => (
              <option key={v} value={v}>{a.audienceLabels[v]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ann-priority" className={labelClass}>{a.priorityLabel}</label>
          <select id="ann-priority" value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>
            {(["LOW", "NORMAL", "HIGH", "URGENT"] as const).map((v) => (
              <option key={v} value={v}>{a.priorityLabels[v]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ann-published" className={labelClass}>{a.publishedAtLabel} *</label>
          <input id="ann-published" type="datetime-local" required value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-expires" className={labelClass}>{a.expiresAtLabel}</label>
          <input id="ann-expires" type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="ann-year" className={labelClass}>{a.yearLabel}</label>
          <select id="ann-year" value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} className={inputClass}>
            <option value="">{a.targetNone}</option>
            {years.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ann-grade" className={labelClass}>{a.gradeLabel}</label>
          <select id="ann-grade" value={gradeId} onChange={(e) => setGradeId(e.target.value)} className={inputClass}>
            <option value="">{a.targetNone}</option>
            {grades.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ann-class" className={labelClass}>{a.classLabel}</label>
          <select id="ann-class" value={classId} onChange={(e) => setClassId(e.target.value)} className={inputClass}>
            <option value="">{a.targetNone}</option>
            {classes.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <label className="flex items-end gap-2.5 pb-3 font-bold text-stone-800 dark:text-stone-100">
          <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="h-5 w-5 accent-teal-700" />
          {a.pinnedLabel}
        </label>
      </div>
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? dict.admin.saving : dict.admin.save}
      </button>
    </form>
  );
}

/* ---------------- Settings ---------------- */

export interface SettingsInitial {
  admissionsOpen: boolean;
  applicationDeadline: string;
  supportEmail: string;
  supportPhone: string;
  emailNotifications: boolean;
}

export function SettingsForm({ lang, dict, initial }: { lang: Locale; dict: Dictionary; initial: SettingsInitial }) {
  const router = useRouter();
  const s = dict.admin.settings;
  const [admissionsOpen, setAdmissionsOpen] = useState(initial.admissionsOpen);
  const [deadline, setDeadline] = useState(initial.applicationDeadline);
  const [supportEmail, setSupportEmail] = useState(initial.supportEmail);
  const [supportPhone, setSupportPhone] = useState(initial.supportPhone);
  const [emailNotifications, setEmailNotifications] = useState(initial.emailNotifications);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const toggle = (
    label: string,
    hint: string,
    checked: boolean,
    onChange: (v: boolean) => void,
  ) => (
    <label className="flex items-start justify-between gap-4 rounded-2xl bg-[#faf9f6] px-4 py-3.5 dark:bg-stone-800/60">
      <span>
        <span className="block font-extrabold text-stone-900 dark:text-white">{label}</span>
        <span className="block text-sm text-stone-500 dark:text-stone-400">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-6 w-6 shrink-0 accent-teal-700"
      />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        const fd = new FormData();
        if (admissionsOpen) fd.set("admissionsOpen", "on");
        fd.set("applicationDeadline", deadline);
        fd.set("supportEmail", supportEmail);
        fd.set("supportPhone", supportPhone);
        if (emailNotifications) fd.set("emailNotifications", "on");
        startTransition(async () => {
          const result = await updateSchoolSettings(lang, fd);
          if (result.status === "success") {
            setError(null);
            setSaved(true);
            router.refresh();
          } else {
            setError(result.code === "validation" ? dict.admin.validationError : dict.admin.serverError);
          }
        });
      }}
      className="space-y-5"
    >
      <ErrorBox message={error} />
      {saved ? (
        <p role="status" className="rounded-2xl bg-teal-50 px-4 py-3 font-bold text-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
          {s.saved}
        </p>
      ) : null}
      {toggle(s.admissionsOpenLabel, s.admissionsOpenHint, admissionsOpen, setAdmissionsOpen)}
      {toggle(s.emailNotificationsLabel, s.emailNotificationsHint, emailNotifications, setEmailNotifications)}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="set-deadline" className={labelClass}>{s.deadlineLabel}</label>
          <input id="set-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="set-email" className={labelClass}>{s.supportEmailLabel}</label>
          <input id="set-email" type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="set-phone" className={labelClass}>{s.supportPhoneLabel}</label>
          <input id="set-phone" type="tel" value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} dir="ltr" className={inputClass} />
        </div>
      </div>
      <button type="submit" disabled={pending} className={cn(primaryBtn)}>
        {pending ? s.saving : s.save}
      </button>
    </form>
  );
}
