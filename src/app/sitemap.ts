import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { locales } from "@/i18n/config";
import { SITE_URL } from "@/lib/site";

const PUBLIC_PATHS: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/stages", priority: 0.9, changeFrequency: "monthly" },
  { path: "/news", priority: 0.7, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
  { path: "/track", priority: 0.5, changeFrequency: "monthly" },
  { path: "/apply", priority: 0.9, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("max");
  const lastModified = new Date();
  return PUBLIC_PATHS.flatMap((entry) =>
    locales.map((lang) => ({
      url: `${SITE_URL}/${lang}${entry.path}`,
      lastModified,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [l, `${SITE_URL}/${l}${entry.path}`]),
        ),
      },
    })),
  );
}
