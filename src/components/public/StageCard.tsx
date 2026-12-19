import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";

type Stage = Dictionary["stages"]["items"][number];

export const STAGE_GRADIENTS: Record<string, string> = {
  elementary: "from-amber-400 via-amber-500 to-orange-500",
  middle: "from-teal-500 via-teal-600 to-emerald-700",
  secondary: "from-sky-600 via-teal-700 to-teal-900",
};

export const STAGE_ICONS: Record<string, IconName> = {
  elementary: "sparkles",
  middle: "flask",
  secondary: "cap",
};

export function StageCard({
  stage,
  lang,
  applyLabel,
  index = 0,
}: {
  stage: Stage;
  lang: Locale;
  applyLabel: string;
  index?: number;
}) {
  return (
    <Reveal delay={index * 120} className="h-full">
      <article
        id={stage.id}
        className="group flex h-full scroll-mt-28 flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-teal-900/10 dark:border-stone-800 dark:bg-stone-900"
      >
        <div
          className={cn(
            "bg-dot-pattern relative flex h-40 items-end justify-between bg-gradient-to-br p-6 text-white",
            STAGE_GRADIENTS[stage.id] ?? STAGE_GRADIENTS.middle,
          )}
        >
          <Icon
            name={STAGE_ICONS[stage.id] ?? "book"}
            className="h-14 w-14 opacity-90 transition-transform duration-300 group-hover:scale-110"
          />
          <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur-sm">
            {stage.grades}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white">{stage.name}</h3>
            <span className="text-sm font-semibold text-teal-700 dark:text-teal-300">{stage.ages}</span>
          </div>
          <p className="mt-3 flex-1 leading-relaxed text-stone-600 dark:text-stone-300">
            {stage.description}
          </p>
          <ul className="mt-5 space-y-2">
            {stage.features.slice(0, 3).map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-sm text-stone-700 dark:text-stone-200">
                <span className="mt-0.5 shrink-0 text-teal-600 dark:text-teal-400">
                  <Icon name="check" className="h-4 w-4" />
                </span>
                {feature}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-4 dark:border-stone-800">
            <span className="text-sm font-bold text-amber-700 dark:text-amber-300">{stage.focus}</span>
            <a
              href={`/${lang}/apply?stage=${stage.id}`}
              className="inline-flex items-center gap-1.5 font-bold text-teal-700 transition-colors hover:text-amber-600 dark:text-teal-300 dark:hover:text-amber-300"
            >
              {applyLabel}
              <Icon name="arrow" className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
            </a>
          </div>
        </div>
      </article>
    </Reveal>
  );
}
