/**
 * Single source of truth for public site-wide constants.
 * School name/tagline/address copy lives in the i18n dictionaries;
 * technical identifiers (URLs, phone hrefs) live here.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.alnoor-school.edu.eg"
).replace(/\/$/, "");

export const SCHOOL_PHONE_DISPLAY = "+20 100 000 0000";
export const SCHOOL_PHONE_HREF = "tel:+201000000000";
export const SCHOOL_WHATSAPP_HREF = "https://wa.me/201000000000";
export const SCHOOL_EMAIL = "info@alnoor.edu.eg";
export const SCHOOL_ADDRESS_QUERY = "Al-Noor Modern School, Tayaran Street, Nasr City, Cairo, Egypt";

export const MAPS_DIRECTIONS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  SCHOOL_ADDRESS_QUERY,
)}`;

export interface SocialLink {
  name: string;
  href: string;
  icon: "facebook" | "instagram" | "youtube" | "x";
}

/** Placeholder profile URLs — replace with the school's real profiles. */
export const SOCIAL_LINKS: SocialLink[] = [
  { name: "Facebook", href: "https://www.facebook.com", icon: "facebook" },
  { name: "Instagram", href: "https://www.instagram.com", icon: "instagram" },
  { name: "YouTube", href: "https://www.youtube.com", icon: "youtube" },
  { name: "X", href: "https://x.com", icon: "x" },
];

/** Numeric home-page stats (labels live in the dictionaries, aligned by index). */
export const HOME_STATS: Array<{ value: number; suffix: string }> = [
  { value: 2400, suffix: "+" },
  { value: 180, suffix: "+" },
  { value: 25, suffix: "+" },
  { value: 98, suffix: "%" },
];
