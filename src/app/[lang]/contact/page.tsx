import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { buildPageMetadata } from "@/lib/seo";
import {
  MAPS_DIRECTIONS_URL,
  SCHOOL_EMAIL,
  SCHOOL_PHONE_DISPLAY,
  SCHOOL_PHONE_HREF,
  SCHOOL_WHATSAPP_HREF,
} from "@/lib/site";
import { Icon, type IconName } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";
import { ContactForm } from "@/components/public/ContactForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return buildPageMetadata({
    lang,
    subPath: "/contact",
    title: dict.seo.contact.title,
    description: dict.seo.contact.description,
    dict,
  });
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const { contact } = dict;

  const infoCards: Array<{
    icon: IconName;
    label: string;
    value: string;
    href?: string;
    ltr?: boolean;
  }> = [
    { icon: "mapPin", label: contact.addressLabel, value: dict.site.address },
    { icon: "phone", label: contact.phoneLabel, value: SCHOOL_PHONE_DISPLAY, href: SCHOOL_PHONE_HREF, ltr: true },
    { icon: "mail", label: contact.emailLabel, value: SCHOOL_EMAIL, href: `mailto:${SCHOOL_EMAIL}`, ltr: true },
    { icon: "clock", label: contact.hoursLabel, value: contact.hoursValue },
  ];

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={contact.eyebrow}
        title={contact.title}
        subtitle={contact.subtitle}
        homeLabel={dict.nav.home}
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        {/* Info cards */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {infoCards.map((card, i) => {
            const inner = (
              <>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700/10 text-teal-800 transition-all duration-300 group-hover:bg-teal-700 group-hover:text-white dark:bg-teal-400/10 dark:text-teal-200">
                  <Icon name={card.icon} className="h-6 w-6" />
                </span>
                <h2 className="mt-4 font-extrabold text-stone-900 dark:text-white">{card.label}</h2>
                <p className="mt-1 leading-relaxed text-stone-600 dark:text-stone-300" dir={card.ltr ? "ltr" : undefined}>
                  {card.value}
                </p>
              </>
            );
            return (
              <Reveal key={card.label} delay={i * 110}>
                {card.href ? (
                  <a
                    href={card.href}
                    className="group block h-full rounded-3xl border border-stone-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900"
                  >
                    {inner}
                  </a>
                ) : (
                  <article className="group h-full rounded-3xl border border-stone-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
                    {inner}
                  </article>
                )}
              </Reveal>
            );
          })}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-5">
          {/* Form */}
          <Reveal className="lg:col-span-3">
            <section className="rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm sm:p-10 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="text-2xl font-extrabold text-stone-900 sm:text-3xl dark:text-white">{contact.formTitle}</h2>
              <p className="mt-2 text-stone-600 dark:text-stone-300">{contact.formSubtitle}</p>
              <div className="mt-8">
                <ContactForm dict={dict} />
              </div>
            </section>
          </Reveal>

          {/* Hours + map + WhatsApp */}
          <div className="space-y-6 lg:col-span-2">
            <Reveal delay={120}>
              <section className="rounded-[2rem] border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-stone-900">
                <h2 className="flex items-center gap-2 text-xl font-extrabold text-stone-900 dark:text-white">
                  <Icon name="clock" className="h-6 w-6 text-teal-700 dark:text-teal-300" />
                  {contact.hoursTitle}
                </h2>
                <dl className="mt-4 divide-y divide-stone-100 dark:divide-stone-800">
                  {contact.hoursList.map((row) => (
                    <div key={row.day} className="flex items-center justify-between gap-4 py-3">
                      <dt className="font-semibold text-stone-700 dark:text-stone-200">{row.day}</dt>
                      <dd className="font-bold text-teal-800 dark:text-teal-200">{row.time}</dd>
                    </div>
                  ))}
                </dl>
                <a
                  href={SCHOOL_WHATSAPP_HREF}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#22c55e] px-6 py-3 font-bold text-white shadow-lg shadow-green-600/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#16a34a]"
                >
                  <Icon name="phone" className="h-5 w-5" />
                  {contact.whatsappLabel}
                </a>
              </section>
            </Reveal>

            <Reveal delay={220}>
              <section className="bg-dot-pattern-dark relative overflow-hidden rounded-[2rem] border border-stone-200 bg-teal-50 p-8 text-center dark:border-stone-800 dark:bg-teal-950/30">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-700 text-white shadow-lg shadow-teal-900/20">
                  <Icon name="mapPin" className="h-8 w-8" />
                </span>
                <h2 className="mt-4 text-xl font-extrabold text-stone-900 dark:text-white">{contact.mapTitle}</h2>
                <p className="mx-auto mt-2 max-w-xs text-stone-600 dark:text-stone-300">{dict.site.address}</p>
                <a
                  href={MAPS_DIRECTIONS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-amber-500 px-6 py-3 font-bold text-stone-950 shadow-lg shadow-amber-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-400"
                >
                  {contact.directionsLabel}
                  <Icon name="arrow" className="h-5 w-5" />
                </a>
              </section>
            </Reveal>
          </div>
        </div>
      </div>
    </>
  );
}
