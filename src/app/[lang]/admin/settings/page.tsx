import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { Icon } from "@/components/ui/icons";
import { SettingsForm } from "@/components/admin/ManagementForms";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";

export const instant = false;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function PasswordFeedback({ dict, searchParams }: { dict: Dictionary; searchParams: SearchParams }) {
  const query = await searchParams;
  const pw = typeof query.pw === "string" ? query.pw : "";
  const s = dict.admin.settings;
  const messages: Record<string, { text: string; tone: "success" | "error" }> = {
    saved: { text: s.passwordSaved, tone: "success" },
    invalid: { text: s.passwordError, tone: "error" },
    mismatch: { text: s.passwordMismatch, tone: "error" },
    short: { text: s.passwordTooShort, tone: "error" },
    ratelimited: { text: s.passwordRateLimited, tone: "error" },
  };
  const entry = messages[pw];
  if (!entry) return null;
  return (
    <p
      role="status"
      className={
        entry.tone === "success"
          ? "mb-5 rounded-2xl bg-teal-50 px-4 py-3 font-bold text-teal-900 dark:bg-teal-950/40 dark:text-teal-100"
          : "mb-5 rounded-2xl bg-red-50 px-4 py-3 font-bold text-red-800 dark:bg-red-950/40 dark:text-red-200"
      }
    >
      {entry.text}
    </p>
  );
}

export default async function AdminSettingsPage({ params, searchParams }: PageProps<"/[lang]/admin/settings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const s = dict.admin.settings;

  const user = await getCurrentUser();
  if (!hasPermission(user, "settings:manage")) {
    return (
      <ForbiddenPanel
        title={dict.admin.forbidden.title}
        body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user?.role ?? "GUARDIAN"])}
      />
    );
  }

  let dbError = false;
  let setting: Awaited<ReturnType<typeof prisma.schoolSetting.findUnique>> = null;
  try {
    setting = await prisma.schoolSetting.findUnique({ where: { singletonKey: "default" } });
  } catch {
    dbError = true;
  }

  const inputClass =
    "mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
  const labelClass = "font-bold text-stone-800 dark:text-stone-100";
  const cardClass =
    "rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-8 dark:border-stone-800 dark:bg-stone-900";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{s.title}</h1>
      <p className="mt-1 text-stone-600 dark:text-stone-300">{s.subtitle}</p>

      {dbError ? (
        <div className="mt-8 rounded-3xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="font-extrabold text-amber-900 dark:text-amber-100">{dict.admin.dbUnavailableTitle}</h2>
          <p className="mt-1 text-amber-800 dark:text-amber-200">{dict.admin.dbUnavailableBody}</p>
        </div>
      ) : (
        <>
          <section className={`${cardClass} mt-8`} aria-label={s.schoolTitle}>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
              <Icon name="settings" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
              {s.schoolTitle}
            </h2>
            <div className="mt-5">
              <SettingsForm
                lang={lang}
                dict={dict}
                initial={{
                  admissionsOpen: setting?.admissionsOpen ?? true,
                  applicationDeadline: setting?.applicationDeadline
                    ? setting.applicationDeadline.toISOString().slice(0, 10)
                    : "",
                  supportEmail: setting?.supportEmail ?? "",
                  supportPhone: setting?.supportPhone ?? "",
                  emailNotifications: setting?.emailNotifications ?? true,
                }}
              />
            </div>
          </section>

          <section className={`${cardClass} mt-6`} aria-label={s.securityTitle}>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
              <Icon name="shield" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
              {s.securityTitle}
            </h2>
            <p className="mt-1 text-stone-600 dark:text-stone-300">{s.securityBody}</p>
            <div className="mt-5">
              <Suspense fallback={null}>
                <PasswordFeedback dict={dict} searchParams={searchParams} />
              </Suspense>
            </div>
            <form method="post" action="/api/auth/change-password" className="space-y-5">
              <input type="hidden" name="lang" value={lang} />
              <div>
                <label htmlFor="pw-current" className={labelClass}>{s.currentPasswordLabel}</label>
                <input id="pw-current" name="currentPassword" type="password" required autoComplete="current-password" dir="ltr" className={inputClass} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="pw-new" className={labelClass}>{s.newPasswordLabel}</label>
                  <input id="pw-new" name="newPassword" type="password" required minLength={8} autoComplete="new-password" dir="ltr" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="pw-confirm" className={labelClass}>{s.confirmPasswordLabel}</label>
                  <input id="pw-confirm" name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" dir="ltr" className={inputClass} />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-700 px-7 py-3 font-bold text-white shadow-md shadow-teal-900/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-teal-600"
              >
                <Icon name="shield" className="h-5 w-5" />
                {s.changePassword}
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
