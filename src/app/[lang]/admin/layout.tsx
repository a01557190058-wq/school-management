import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/permissions";
import { Icon } from "@/components/ui/icons";
import { AdminShell } from "@/components/admin/AdminShell";

// Admin area reads the session cookie + DB-backed pages: allow blocking renders.
export const instant = false;

export default async function AdminLayout({ children, params }: LayoutProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login`);
  if (!isStaffRole(user.role)) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center px-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300">
          <Icon name="shield" className="h-8 w-8" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold text-stone-900 dark:text-white">{dict.admin.forbidden.title}</h1>
        <p className="mt-2 leading-relaxed text-stone-600 dark:text-stone-300">
          {dict.admin.forbidden.body.replace("{role}", dict.admin.roles[user.role])}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/${lang}`}
            className="inline-flex min-h-11 items-center rounded-full bg-teal-700 px-6 py-2.5 font-bold text-white hover:bg-teal-600"
          >
            {dict.admin.login.backHome}
          </Link>
          <form method="post" action="/api/auth/logout">
            <input type="hidden" name="lang" value={lang} />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-full border-2 border-stone-300 px-6 py-2.5 font-bold text-stone-700 hover:border-teal-700 dark:border-stone-600 dark:text-stone-200"
            >
              {dict.admin.nav.logout}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const cookieStore = await cookies();
  const defaultCollapsed = cookieStore.get("sidebar_collapsed")?.value === "1";

  return (
    <AdminShell lang={lang} dict={dict} user={user} defaultCollapsed={defaultCollapsed}>
      {children}
    </AdminShell>
  );
}
