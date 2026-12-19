import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { ApplyButton } from "@/components/ui/Buttons";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";
import { STAGE_GRADIENTS, STAGE_ICONS } from "@/components/public/StageCard";

export async function generateMetadata({ params }: PageProps<"/[lang]/stages">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/stages",
    title: dict.seo.stages.title,
    description: dict.seo.stages.description,
    dict,
  });
}

export default async function StagesPage({ params }: PageProps<"/[lang]/stages">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { stages } = dict;

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={stages.eyebrow}
        title={stages.title}
        subtitle={stages.subtitle}
        homeLabel={dict.nav.home}
      />

      <div className="mx-auto w-full max-w-6xl space-y-16 px-4 py-20 sm:px-6 sm:py-24">
        {stages.items.map((stage, i) => (
          <Reveal key={stage.id}>
            <article
              id={stage.id}
              className="grid scroll-mt-28 gap-8 overflow-hidden rounded-[2rem] border border-stone-200 bg-white shadow-sm lg:grid-cols-5 dark:border-stone-800 dark:bg-stone-900"
            >
              {/* Visual panel */}
              <div
                className={cn(
                  "bg-dot-pattern relative flex min-h-56 flex-col justify-between bg-gradient-to-br p-8 text-white lg:col-span-2",
                  STAGE_GRADIENTS[stage.id] ?? STAGE_GRADIENTS.middle,
                )}
              >
                <Icon
                  name={STAGE_ICONS[stage.id] ?? "book"}
                  className="h-20 w-20 opacity-90"
                />
                <div>
                  <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-bold backdrop-blur-sm">
                    {stage.grades}
                  </span>
                  <p className="mt-3 text-lg font-semibold text-white/85">{stage.ages}</p>
                  <p className="mt-1 inline-block rounded-full bg-stone-950/25 px-3 py-1 text-sm font-bold">
                    {stage.focus}
                  </p>
                </div>
              </div>

              {/* Details (alternating direction on large screens) */}
              <div className={cn("p-8 sm:p-10 lg:col-span-3", i % 2 === 1 && "lg:order-first")}>
                <h2 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">
                  {stage.name}
                </h2>
                <p className="mt-4 leading-loose text-pretty text-stone-700 dark:text-stone-200">
                  {stage.description}
                </p>
                <ul className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {stage.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-stone-700 dark:text-stone-200">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700/10 text-teal-800 dark:bg-teal-400/10 dark:text-teal-200">
                        <Icon name="check" className="h-3.5 w-3.5" />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>
                <ApplyButton href={`/${lang}/apply?stage=${stage.id}`} className="mt-8">
                  {dict.apply.title} · {stage.name}
                </ApplyButton>
              </div>
            </article>
          </Reveal>
        ))}

        {/* Transition note */}
        <Reveal>
          <aside className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-400 to-amber-600 p-8 text-stone-950 shadow-lg shadow-amber-500/20 sm:p-10">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-stone-950/10">
                <Icon name="users" className="h-8 w-8" />
              </span>
              <div>
                <h2 className="text-2xl font-extrabold">{stages.noteTitle}</h2>
                <p className="mt-1 max-w-3xl leading-relaxed font-medium text-stone-800">{stages.noteBody}</p>
              </div>
            </div>
          </aside>
        </Reveal>
      </div>
    </>
  );
}
