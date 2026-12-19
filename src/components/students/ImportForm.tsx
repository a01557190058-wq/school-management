"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { importStudents, type ImportState } from "@/app/[lang]/admin/students/import/actions";
import { Icon } from "@/components/ui/icons";

const initialState: ImportState = { status: "idle" };

export function ImportForm({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const imp = dict.students.import;
  const [state, formAction, pending] = useActionState(
    (prev: ImportState, fd: FormData) => importStudents(lang, prev, fd),
    initialState,
  );

  return (
    <div>
      <form action={formAction} noValidate>
        <label htmlFor="import-file" className="font-bold text-stone-800 dark:text-stone-100">
          {imp.fileLabel}
        </label>
        <input
          id="import-file"
          name="file"
          type="file"
          required
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="mt-2 block w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-800 file:me-4 file:rounded-full file:border-0 file:bg-teal-700 file:px-4 file:py-2 file:font-bold file:text-white hover:file:bg-teal-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        />
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{imp.fileHint}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-8 py-3 font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Icon name="upload" className="h-5 w-5" />
            {pending ? imp.importing : imp.submit}
          </button>
          <a
            href={`/api/students/export?format=csv&template=1&lang=${lang}`}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-stone-300 px-6 py-3 font-bold text-stone-700 transition-colors hover:border-teal-700 hover:text-teal-800 dark:border-stone-600 dark:text-stone-200"
          >
            <Icon name="file" className="h-5 w-5" />
            {imp.downloadTemplate}
          </a>
        </div>
      </form>

      {state.status === "error" ? (
        <p role="alert" className="mt-6 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {state.code === "validation" ? imp.validationError : imp.serverError}
        </p>
      ) : null}

      {state.status === "success" ? (
        <div className="mt-8">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-teal-50 p-5 text-center dark:bg-teal-950/40">
              <p className="text-3xl font-extrabold text-teal-800 dark:text-teal-100">{state.created}</p>
              <p className="mt-1 font-bold text-teal-900 dark:text-teal-200">
                {imp.resultCreated.replace("{count}", "")}
              </p>
            </div>
            <div className="rounded-2xl bg-sky-50 p-5 text-center dark:bg-sky-950/40">
              <p className="text-3xl font-extrabold text-sky-800 dark:text-sky-100">{state.updated}</p>
              <p className="mt-1 font-bold text-sky-900 dark:text-sky-200">
                {imp.resultUpdated.replace("{count}", "")}
              </p>
            </div>
            <div className="rounded-2xl bg-red-50 p-5 text-center dark:bg-red-950/40">
              <p className="text-3xl font-extrabold text-red-800 dark:text-red-100">{state.failed}</p>
              <p className="mt-1 font-bold text-red-900 dark:text-red-200">
                {imp.resultFailed.replace("{count}", "")}
              </p>
            </div>
          </div>

          {state.errors.length > 0 ? (
            <div className="mt-6">
              <h3 className="font-extrabold text-stone-900 dark:text-white">{imp.errorsTitle}</h3>
              <ul className="mt-3 space-y-2">
                {state.errors.map((err) => (
                  <li
                    key={`${err.row}-${err.message}`}
                    className="flex flex-wrap gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm dark:bg-red-950/30"
                  >
                    <span className="font-extrabold text-red-800 dark:text-red-200">
                      {imp.rowLabel.replace("{row}", String(err.row))}
                    </span>
                    <span className="text-red-700 dark:text-red-200">{err.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
