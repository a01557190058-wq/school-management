import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";

/** Public pages are indexable; internal staff screens are excluded. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: locales.flatMap((lang) => [
        `/${lang}/apply/confirmation`,
        `/${lang}/login`,
        `/${lang}/dashboard`,
        `/${lang}/admin`,
      ]),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
