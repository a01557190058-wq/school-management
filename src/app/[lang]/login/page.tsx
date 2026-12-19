import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/permissions";
import { Icon } from "@/components/ui/icons";

// Reads the session cookie to bounce signed-in users: allow a blocking render.
export const instant = false;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: dict.admin.login.title,
    description: dict.admin.login.subtitle,
    robots: { index: false, follow: false },
  };
}

async function LoginForm({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const hasError = typeof query.error === "string" && query.error !== "";
  const errorText =
    query.error === "ratelimited" ? dict.admin.login.rateLimitedError : dict.admin.login.invalidError;
  const nextRaw = typeof query.next === "string" ? query.next : "";
  const next = nextRaw.startsWith(`/${lang}/`) && !nextRaw.startsWith("//") ? nextRaw : `/${lang}/admin`;
  const login = dict.admin.login;

  return (
    <form method="post" action="/api/auth/login" className="mt-8 space-y-5">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="next" value={next} />
      {hasError ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {errorText}
        </p>
      ) : null}
      <div>
        <label htmlFor="login-email" className="font-bold text-stone-800 dark:text-stone-100">
          {login.emailLabel}
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          required
          autoComplete="username"
          dir="ltr"
          placeholder="admin@school.local"
          className="mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white"
        />
      </div>
      <div>
        <label htmlFor="login-password" className="font-bold text-stone-800 dark:text-stone-100">
          {login.passwordLabel}
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          dir="ltr"
          className="mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white"
        />
      </div>
      <button
        type="submit"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-8 py-3 text-lg font-extrabold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400"
      >
        {login.submit}
        <Icon name="arrow" className="h-5 w-5" />
      </button>
      <p className="text-center text-sm text-stone-500 dark:text-stone-400">{login.hint}</p>
    </form>
  );
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  const user = await getCurrentUser();
  if (user) redirect(isStaffRole(user.role) ? `/${lang}/admin` : `/${lang}`);

  const login = dict.admin.login;

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 text-white lg:flex lg:flex-col lg:justify-end lg:p-12">
        <div className="bg-dot-pattern absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="animate-float-slow absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-500 text-stone-950 shadow-xl shadow-amber-500/30">
            <Icon name="cap" className="h-9 w-9" />
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-balance">{dict.site.name}</h1>
          <p className="mt-3 max-w-md text-lg leading-relaxed text-teal-50/90">{dict.site.tagline}</p>
        </div>
      </section>

      <section className="flex items-center justify-center bg-white px-4 py-12 sm:px-8 dark:bg-stone-950">
        <div className="w-full max-w-md">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white lg:hidden">
            <Icon name="cap" className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">{login.title}</h1>
          <p className="mt-2 text-stone-600 dark:text-stone-300">{login.subtitle}</p>

          <Suspense
            fallback={
              <div aria-hidden="true" className="mt-8 min-h-64 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />
            }
          >
            <LoginForm lang={lang} dict={dict} searchParams={searchParams} />
          </Suspense>

          <Link
            href={`/${lang}`}
            className="mt-8 inline-flex items-center gap-1.5 font-bold text-teal-800 transition-colors hover:text-amber-600 dark:text-teal-200"
          >
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
            {login.backHome}
          </Link>
        </div>
      </section>
    </main>
  );
}
