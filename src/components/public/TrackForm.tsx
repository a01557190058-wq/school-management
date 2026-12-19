"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/utils";
import { trackApplication, type TrackFormState } from "@/app/[lang]/track/actions";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";

const initialState: TrackFormState = { status: "idle" };

const STATUS_ORDER = ["draft", "submitted", "underReview", "accepted", "enrolled"] as const;

const STATUS_KEY_BY_ENUM = {
  DRAFT: "draft",
  SUBMITTED: "submitted",
  UNDER_REVIEW: "underReview",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  WAITLISTED: "waitlisted",
  ENROLLED: "enrolled",
  WITHDRAWN: "withdrawn",
} as const;

export function TrackForm({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const { track } = dict;
  const [state, formAction, pending] = useActionState(
    (prev: TrackFormState, fd: FormData) => trackApplication(lang, prev, fd),
    initialState,
  );

  const inputClass =
    "mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
  const labelClass = "font-bold text-stone-800 dark:text-stone-100";

  const statusKey =
    state.status === "found"
      ? STATUS_KEY_BY_ENUM[state.application.status as keyof typeof STATUS_KEY_BY_ENUM]
      : null;

  const activeStepIndex =
    state.status === "found"
      ? (STATUS_ORDER as readonly string[]).indexOf(statusKey ?? "")
      : -1;

  return (
    <div>
      <form action={formAction} noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="applicationNumber" className={labelClass}>{track.numberLabel}</label>
            <input
              id="applicationNumber"
              name="applicationNumber"
              type="text"
              required
              placeholder={track.numberPlaceholder}
              dir="ltr"
              autoComplete="off"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>{track.phoneLabel}</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              required
              placeholder={track.phonePlaceholder}
              dir="ltr"
              autoComplete="tel"
              className={inputClass}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-8 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? track.searching : track.submit}
          {!pending ? <Icon name="arrow" className="h-5 w-5" /> : null}
        </button>
      </form>

      {state.status === "error" ? (
        <p role="alert" className="mt-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {state.code === "rate-limited" ? track.rateLimitedError : track.invalidInput}
        </p>
      ) : null}

      {state.status === "notfound" ? (
        <div role="alert" className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
          <h3 className="text-lg font-extrabold text-red-900 dark:text-red-100">{track.notFoundTitle}</h3>
          <p className="mt-1 leading-relaxed text-red-800 dark:text-red-200">{track.notFoundBody}</p>
        </div>
      ) : null}

      {state.status === "found" ? (
        <Reveal>
          <section aria-label={track.foundTitle} className="mt-8 overflow-hidden rounded-3xl border border-teal-200 bg-teal-50/60 dark:border-teal-900 dark:bg-teal-950/30">
            <div className="border-b border-teal-100 p-6 sm:p-8 dark:border-teal-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xl font-extrabold text-stone-900 dark:text-white">{track.foundTitle}</h3>
                <span dir="ltr" className="rounded-full bg-teal-700 px-4 py-1.5 font-mono text-sm font-bold text-white">
                  {state.application.applicationNumber}
                </span>
              </div>

              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{track.studentLabel}</dt>
                  <dd className="font-extrabold text-stone-900 dark:text-white">{state.application.studentName}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{track.submittedOn}</dt>
                  <dd className="font-extrabold text-stone-900 dark:text-white">{formatDate(state.application.submittedAt, lang)}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{track.desiredGrade}</dt>
                  <dd className="font-extrabold text-stone-900 dark:text-white">{state.application.desiredGradeName}</dd>
                </div>
                <div>
                  <dt className="text-sm font-semibold text-stone-500 dark:text-stone-400">{track.academicYear}</dt>
                  <dd className="font-extrabold text-stone-900 dark:text-white">{state.application.academicYearName}</dd>
                </div>
              </dl>
            </div>

            {/* Status timeline */}
            <div className="p-6 sm:p-8">
              <h4 className="font-extrabold text-stone-900 dark:text-white">{track.statusTitle}</h4>
              {statusKey && ["rejected", "waitlisted", "withdrawn"].includes(statusKey) ? (
                <p className="mt-3 inline-block rounded-full bg-amber-100 px-4 py-1.5 font-extrabold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                  {track.statusLabels[statusKey]}
                </p>
              ) : (
                <ol className="mt-5 flex items-start">
                  {STATUS_ORDER.map((key, i) => {
                    const reached = i <= activeStepIndex;
                    return (
                      <li key={key} className="relative flex-1 text-center">
                        {i > 0 ? (
                          <span
                            aria-hidden="true"
                            className={`absolute top-4 end-1/2 h-1 w-full ${i <= activeStepIndex ? "bg-teal-600" : "bg-stone-300 dark:bg-stone-700"}`}
                          />
                        ) : null}
                        <span
                          className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ${
                            reached ? "bg-teal-700 text-white" : "bg-stone-200 text-stone-500 dark:bg-stone-800 dark:text-stone-400"
                          }`}
                        >
                          {reached ? <Icon name="check" className="h-4 w-4" /> : i + 1}
                        </span>
                        <span
                          className={`mt-2 block px-1 text-xs font-bold sm:text-sm ${
                            reached ? "text-teal-900 dark:text-teal-100" : "text-stone-500 dark:text-stone-400"
                          }`}
                        >
                          {track.statusLabels[key]}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              <h4 className="mt-8 font-extrabold text-stone-900 dark:text-white">
                {track.documentsReceived} ({state.application.documents.length})
              </h4>
              {state.application.documents.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {state.application.documents.map((doc) => (
                    <li
                      key={doc.fileName}
                      className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    >
                      <Icon name="file" className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
                      <span className="truncate">{doc.fileName}</span>
                      <span className="ms-auto shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                        {doc.type.replaceAll("_", " ")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-stone-600 dark:text-stone-300">{track.noDocuments}</p>
              )}
            </div>
          </section>
        </Reveal>
      ) : null}
    </div>
  );
}
