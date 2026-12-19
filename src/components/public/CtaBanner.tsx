import type { Locale } from "@/i18n/config";
import { ApplyButton, GhostButton } from "@/components/ui/Buttons";
import { Reveal } from "@/components/ui/Reveal";

/** Closing call-to-action band reused at the foot of public pages. */
export function CtaBanner({
  lang,
  title,
  body,
  applyLabel,
  contactLabel,
}: {
  lang: Locale;
  title: string;
  body: string;
  applyLabel: string;
  contactLabel: string;
}) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-teal-900 via-teal-800 to-teal-700 px-6 py-12 text-center text-white shadow-2xl shadow-teal-900/20 sm:px-12 sm:py-16">
          <div className="bg-dot-pattern absolute inset-0 opacity-50" aria-hidden="true" />
          <div
            className="animate-float-slow absolute -top-16 end-10 h-48 w-48 rounded-full bg-amber-400/25 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">{title}</h2>
            <p className="mt-3 text-lg leading-relaxed text-teal-50/90 text-pretty">{body}</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <ApplyButton href={`/${lang}/apply`} className="px-8 text-lg">
                {applyLabel}
              </ApplyButton>
              <GhostButton href={`/${lang}/contact`} tone="light">
                {contactLabel}
              </GhostButton>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
