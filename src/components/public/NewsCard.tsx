import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";

type NewsItem = Dictionary["news"]["items"][number];

export function NewsCard({ item, lang, index }: { item: NewsItem; lang: Locale; index: number }) {
  return (
    <article
      id={`news-${index}`}
      className="group flex h-full scroll-mt-28 flex-col rounded-3xl border border-stone-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-teal-900/10 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
          {item.category}
        </span>
        <time dateTime={item.date} className="text-sm font-medium text-stone-500 dark:text-stone-400">
          {formatDate(item.date, lang)}
        </time>
      </div>
      <h3 className="mt-4 text-xl font-extrabold text-balance text-stone-900 transition-colors group-hover:text-teal-800 dark:text-white dark:group-hover:text-teal-200">
        {item.title}
      </h3>
      <p className="mt-2 flex-1 leading-relaxed text-pretty text-stone-600 dark:text-stone-300">
        {item.excerpt}
      </p>
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-300">
        <Icon name="calendar" className="h-4 w-4" />
        {formatDate(item.date, lang)}
      </span>
    </article>
  );
}
