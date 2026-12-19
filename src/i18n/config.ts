/**
 * Supported locales. Arabic first: the default locale is "ar" (RTL),
 * English ("en", LTR) is the second supported locale.
 * Keep this list in sync with src/proxy.ts, dictionaries/*.json and <html dir>.
 */
export const locales = ["ar", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

export const rtlLocales: readonly Locale[] = ["ar"];

export function isRtlLocale(locale: Locale): boolean {
  return rtlLocales.includes(locale);
}

export function hasLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function dirForLocale(locale: Locale): "rtl" | "ltr" {
  return isRtlLocale(locale) ? "rtl" : "ltr";
}
