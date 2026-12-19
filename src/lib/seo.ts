import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { locales } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { SITE_URL } from "@/lib/site";

/** Absolute-ish path for a locale + sub-path, e.g. ("ar", "/about") -> "/ar/about". */
export function localePath(locale: Locale, subPath = ""): string {
  return `/${locale}${subPath === "/" ? "" : subPath}`;
}

/**
 * Build per-page metadata with canonical + hreflang alternates and
 * Open Graph / Twitter cards. Page `title` strings rely on the
 * root layout's title template ("%s | School name").
 */
export function buildPageMetadata({
  lang,
  subPath = "",
  title,
  description,
  dict,
}: {
  lang: Locale;
  subPath?: string;
  title: string;
  description: string;
  dict: Dictionary;
}): Metadata {
  const path = localePath(lang, subPath);
  const url = `${SITE_URL}${path}`;
  const other: Locale = lang === "ar" ? "en" : "ar";

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        locales.map((l) => [l, `${SITE_URL}${localePath(l, subPath)}`]),
      ),
    },
    openGraph: {
      title: `${title} | ${dict.site.name}`,
      description,
      url,
      siteName: dict.site.name,
      locale: lang === "ar" ? "ar_EG" : "en_US",
      alternateLocale: other === "ar" ? "ar_EG" : "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${dict.site.name}`,
      description,
    },
    robots: { index: true, follow: true },
  };
}
