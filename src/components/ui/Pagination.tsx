import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

function pageHref(basePath: string, params: Record<string, string>, page: number): string {
  const query = new URLSearchParams(params);
  if (page > 1) query.set("page", String(page));
  else query.delete("page");
  const qs = query.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Server-rendered pagination links preserving the current filter params. */
export function Pagination({
  basePath,
  params,
  page,
  totalPages,
  previousLabel,
  nextLabel,
  pageLabel,
}: {
  basePath: string;
  params: Record<string, string>;
  page: number;
  totalPages: number;
  previousLabel: string;
  nextLabel: string;
  pageLabel: string;
}) {
  if (totalPages <= 1) return null;

  const windowPages: number[] = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(totalPages, page + 2); p += 1) {
    windowPages.push(p);
  }

  const linkClass =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 font-bold transition-colors";

  return (
    <nav aria-label={pageLabel} className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link
          href={pageHref(basePath, params, page - 1)}
          className={cn(linkClass, "gap-1.5 border-stone-300 text-stone-700 hover:border-teal-700 hover:text-teal-800 dark:border-stone-700 dark:text-stone-200")}
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
          {previousLabel}
        </Link>
      ) : null}

      {windowPages.map((p) => (
        <Link
          key={p}
          href={pageHref(basePath, params, p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(
            linkClass,
            p === page
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-stone-300 bg-white text-stone-700 hover:border-teal-700 hover:text-teal-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200",
          )}
        >
          {p}
        </Link>
      ))}

      {page < totalPages ? (
        <Link
          href={pageHref(basePath, params, page + 1)}
          className={cn(linkClass, "gap-1.5 border-stone-300 text-stone-700 hover:border-teal-700 hover:text-teal-800 dark:border-stone-700 dark:text-stone-200")}
        >
          {nextLabel}
          <Icon name="arrow" className="h-4 w-4" />
        </Link>
      ) : null}

      <span className="ms-2 text-sm font-semibold text-stone-500 dark:text-stone-400">{pageLabel}</span>
    </nav>
  );
}
