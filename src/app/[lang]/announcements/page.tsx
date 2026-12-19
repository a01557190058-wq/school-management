import { Suspense } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { PageHero } from "@/components/public/PageHero";

async function PublicAnnouncements({ lang }: { lang: Locale }) {
  const dict = await getDictionary(lang);
  await io();
  const now = new Date();

  let announcements: Prisma.AnnouncementGetPayload<{
    include: {
      class: { include: { grade: { select: { nameEn: true; nameAr: true } } } };
      grade: { select: { nameEn: true; nameAr: true } };
    };
  }>[] = [];
  try {
    announcements = await prisma.announcement.findMany({
      where: {
        audience: "ALL",
        publishedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      include: {
        class: { include: { grade: { select: { nameEn: true, nameAr: true } } } },
        grade: { select: { nameEn: true, nameAr: true } },
      },
    });
  } catch {
    announcements = [];
  }

  if (announcements.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
        <h2 className="text-xl font-extrabold text-stone-900 dark:text-white">{dict.announcements.emptyTitle}</h2>
        <p className="mt-2 text-stone-600 dark:text-stone-300">{dict.announcements.emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {announcements.map((item, i) => (
        <Reveal key={item.id} delay={(i % 2) * 120}>
          <article className="h-full rounded-3xl border border-stone-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center gap-2">
              {item.isPinned ? (
                <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-stone-950">
                  {dict.admin.announcementsAdmin.pinnedLabel}
                </span>
              ) : null}
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-extrabold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
                {item.priority.replaceAll("_", " ")}
              </span>
              {item.class ? (
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  {lang === "ar" ? item.class.grade.nameAr : item.class.grade.nameEn} · {item.class.name}
                </span>
              ) : item.grade ? (
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  {lang === "ar" ? item.grade.nameAr : item.grade.nameEn}
                </span>
              ) : null}
              <time className="ms-auto inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 dark:text-stone-400" dateTime={item.publishedAt.toISOString()}>
                <Icon name="calendar" className="h-4 w-4" />
                {formatDate(item.publishedAt, lang)}
              </time>
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-balance text-stone-900 dark:text-white">
              {lang === "ar" ? item.titleAr : item.titleEn}
            </h2>
            <p className="mt-2 leading-relaxed whitespace-pre-line text-pretty text-stone-600 dark:text-stone-300">
              {lang === "ar" ? item.bodyAr : item.bodyEn}
            </p>
          </article>
        </Reveal>
      ))}
    </div>
  );
}

export default async function PublicAnnouncementsPage({ params }: PageProps<"/[lang]/announcements">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <>
      <PageHero
        lang={lang}
        eyebrow={dict.announcements.title}
        title={dict.announcements.title}
        subtitle={dict.announcements.description}
        homeLabel={dict.nav.home}
      />
      <div className={cn("mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20")}>
        <Suspense
          fallback={<div aria-hidden="true" className="min-h-72 animate-pulse rounded-3xl bg-stone-200/60 dark:bg-stone-800" />}
        >
          <PublicAnnouncements lang={lang} />
        </Suspense>
      </div>
    </>
  );
}
