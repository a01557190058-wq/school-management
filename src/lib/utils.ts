/** Minimal className joiner (swap for clsx + tailwind-merge when styles grow). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Locale-aware date formatting: "ar-EG" for Arabic, "en-GB" for English. */
export function formatDate(date: Date | string, locale: "ar" | "en"): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
  }).format(typeof date === "string" ? new Date(date) : date);
}
