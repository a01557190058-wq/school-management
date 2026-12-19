import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { ForbiddenPanel } from "@/components/admin/ForbiddenPanel";
import { Icon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const ENTITY_TYPES = ["Student", "Application", "Guardian", "Class", "Document", "AcademicYear", "Grade", "User", "Announcement"] as const;
const ACTIONS = ["CREATE", "UPDATE", "DELETE", "STATUS_CHANGE", "LOGIN", "LOGOUT", "EXPORT", "OTHER"] as const;

function formatDateTime(date: Date, lang: Locale): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

async function AuditLogsSection({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: SearchParams;
}) {
  const a = dict.auditLog;
  const currentUser = await getCurrentUser();
  if (!hasPermission(currentUser, "audit:view")) {
    return (
      <ForbiddenPanel
        title={dict.admin.forbidden.title}
        body={dict.admin.forbidden.body.replace("{role}", dict.admin.roles[currentUser?.role ?? "GUARDIAN"])}
      />
    );
  }
  const query = await searchParams;
  const str = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const entity = str("entity");
  const action = str("action");
  const page = Math.max(parseInt(str("page") || "1", 10) || 1, 1);
  const pageSize = 15;

  let dbError = false;
  let total = 0;
  let rows: Prisma.AuditLogGetPayload<{
    include: { actor: { select: { fullName: true; email: true } } };
  }>[] = [];
  try {
    const where: Prisma.AuditLogWhereInput = {};
    if ((ENTITY_TYPES as readonly string[]).includes(entity)) where.entityType = entity;
    if ((ACTIONS as readonly string[]).includes(action)) {
      where.action = action as (typeof ACTIONS)[number];
    }
    [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { actor: { select: { fullName: true, email: true } } },
      }),
    ]);
  } catch {
    dbError = true;
  }

  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const paginationParams: Record<string, string> = {};
  if (entity) paginationParams.entity = entity;
  if (action) paginationParams.action = action;

  const selectClass =
    "mt-1.5 min-h-11 w-full rounded-2xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";
  const thClass = "px-4 py-3 text-start text-sm font-extrabold text-stone-500 dark:text-stone-400";
  const tdClass = "px-4 py-3.5 align-top";

  const entityLink = (entityType: string, entityId: string | null) => {
    if (!entityId) return null;
    if (entityType === "Student") return `/${lang}/admin/students/${entityId}`;
    if (entityType === "Application") return `/${lang}/admin/applications/${entityId}`;
    return null;
  };

  return (
    <div>
      {dbError ? (
        <div className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-8 dark:border-amber-900 dark:bg-amber-950/30" role="alert">
          <h2 className="text-xl font-extrabold text-amber-900 dark:text-amber-100">{a.dbUnavailableTitle}</h2>
          <p className="mt-2 text-amber-800 dark:text-amber-200">{a.dbUnavailableBody}</p>
        </div>
      ) : null}

      <form method="get" action={`/${lang}/admin/audit-logs`} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label htmlFor="audit-entity" className="text-sm font-bold text-stone-700 dark:text-stone-200">{a.entityLabel}</label>
            <select id="audit-entity" name="entity" defaultValue={entity} className={selectClass}>
              <option value="">{a.allEntities}</option>
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="audit-action" className="text-sm font-bold text-stone-700 dark:text-stone-200">{a.actionLabel}</label>
            <select id="audit-action" name="action" defaultValue={action} className={selectClass}>
              <option value="">{a.allActions}</option>
              {ACTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2 md:col-span-2 xl:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-700 px-6 py-2.5 font-bold text-white shadow-md shadow-teal-900/20 transition-colors hover:bg-teal-600"
            >
              <Icon name="search" className="h-4 w-4" />
              {a.applyFilters}
            </button>
            <Link
              href={`/${lang}/admin/audit-logs`}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-stone-300 px-5 py-2 font-bold text-stone-700 transition-colors hover:border-teal-700 dark:border-stone-600 dark:text-stone-200"
            >
              {a.clearFilters}
            </Link>
          </div>
        </div>
      </form>

      {!dbError ? (
        <>
          <p className="mt-6 font-bold text-stone-700 dark:text-stone-200">
            {a.resultsCount.replace("{count}", String(total))}
          </p>

          {rows.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
              <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{a.emptyTitle}</h2>
              <p className="mt-2 text-stone-600 dark:text-stone-300">{a.emptyBody}</p>
            </div>
          ) : (
            <>
              <div className="mt-4 overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
                <table className="w-full min-w-[820px] border-collapse">
                  <thead>
                    <tr className="border-b border-stone-100 bg-[#faf9f6] dark:border-stone-800 dark:bg-stone-900">
                      <th scope="col" className={thClass}>{a.dateColumn}</th>
                      <th scope="col" className={thClass}>{a.actorColumn}</th>
                      <th scope="col" className={thClass}>{a.actionColumn}</th>
                      <th scope="col" className={thClass}>{a.entityColumn}</th>
                      <th scope="col" className={thClass}>{a.detailsColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((log) => {
                      const href = entityLink(log.entityType, log.entityId);
                      return (
                        <tr key={log.id} className="border-b border-stone-100 last:border-0 dark:border-stone-800">
                          <td className={tdClass}>
                            <time dateTime={log.createdAt.toISOString()} className="whitespace-nowrap font-semibold text-stone-700 dark:text-stone-200">
                              {formatDateTime(log.createdAt, lang)}
                            </time>
                          </td>
                          <td className={tdClass}>
                            <span className="font-bold text-stone-800 dark:text-stone-100">
                              {log.actor?.fullName ?? a.system}
                            </span>
                            {log.actor?.email ? (
                              <span className="block text-sm text-stone-500" dir="ltr">{log.actor.email}</span>
                            ) : null}
                          </td>
                          <td className={tdClass}>
                            <span className="inline-block rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-extrabold text-white">
                              {log.action.replaceAll("_", " ")}
                            </span>
                          </td>
                          <td className={tdClass}>
                            <span className="font-bold text-stone-800 dark:text-stone-100">{log.entityType}</span>
                            {log.entityId ? (
                              href ? (
                                <Link href={href} dir="ltr" className="block max-w-44 truncate font-mono text-xs text-teal-800 hover:underline dark:text-teal-200" title={log.entityId}>
                                  {log.entityId}
                                </Link>
                              ) : (
                                <span dir="ltr" className="block max-w-44 truncate font-mono text-xs text-stone-500" title={log.entityId}>
                                  {log.entityId}
                                </span>
                              )
                            ) : null}
                          </td>
                          <td className={tdClass}>
                            {log.oldValues || log.newValues ? (
                              <details>
                                <summary className="cursor-pointer font-bold text-teal-800 dark:text-teal-200">
                                  {a.detailsColumn}
                                </summary>
                                <pre dir="ltr" className="mt-2 max-w-md overflow-x-auto rounded-xl bg-stone-900 p-3 text-left text-xs text-stone-100">
                                  {JSON.stringify({ before: log.oldValues ?? null, after: log.newValues ?? null }, null, 2)}
                                </pre>
                              </details>
                            ) : (
                              <span className="text-stone-400">{a.noDetails}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                basePath={`/${lang}/admin/audit-logs`}
                params={paginationParams}
                page={page}
                totalPages={totalPages}
                previousLabel={a.previous}
                nextLabel={a.next}
                pageLabel={a.pageOf.replace("{page}", String(page)).replace("{total}", String(totalPages))}
              />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export default async function AuditLogsPage({ params, searchParams }: PageProps<"/[lang]/admin/audit-logs">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl dark:text-white">
        <Icon name="shield" className="h-9 w-9 text-teal-700 dark:text-teal-300" />
        {dict.auditLog.title}
      </h1>
      <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">{dict.auditLog.subtitle}</p>
      <div className="mt-8">
        <Suspense
          fallback={
            <div aria-hidden="true" className="min-h-80 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />
          }
        >
          <AuditLogsSection lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
