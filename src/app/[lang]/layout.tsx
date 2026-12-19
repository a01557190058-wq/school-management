import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { Cairo, Inter } from "next/font/google";
import { dirForLocale, hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SCHOOL_EMAIL, SCHOOL_PHONE_DISPLAY, SITE_URL } from "@/lib/site";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteChrome } from "@/components/layout/SiteChrome";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const cairo = Cairo({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  display: "swap",
});

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  const isArabic = lang === "ar";

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: isArabic ? dict.metadata.title : dict.seo.home.title,
      template: `%s | ${dict.site.name}`,
    },
    description: dict.metadata.description,
    applicationName: dict.site.name,
    keywords: isArabic
      ? ["مدرسة في القاهرة", "مدرسة خاصة مدينة نصر", "مدرسة النور الحديثة", "قبول المدارس", "مدارس ثنائية اللغة"]
      : ["school in Cairo", "private school Nasr City", "Al-Noor Modern School", "school admissions Egypt", "bilingual school Cairo"],
    authors: [{ name: dict.site.name, url: SITE_URL }],
    creator: dict.site.name,
    publisher: dict.site.name,
    robots: { index: true, follow: true },
    alternates: {
      canonical: `${SITE_URL}/${lang}`,
      languages: {
        ar: `${SITE_URL}/ar`,
        en: `${SITE_URL}/en`,
      },
    },
    openGraph: {
      title: dict.seo.home.title,
      description: dict.metadata.description,
      url: `${SITE_URL}/${lang}`,
      siteName: dict.site.name,
      locale: isArabic ? "ar_EG" : "en_US",
      alternateLocale: isArabic ? "en_US" : "ar_EG",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: dict.seo.home.title,
      description: dict.metadata.description,
    },
  };
}

export function generateStaticParams() {
  return [{ lang: "ar" }, { lang: "en" }];
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dict = await getDictionary(lang);

  const schoolJsonLd = {
    "@context": "https://schema.org",
    "@type": "School",
    name: dict.site.name,
    alternateName: lang === "ar" ? "Al-Noor Modern School" : dict.site.name,
    url: `${SITE_URL}/${lang}`,
    email: SCHOOL_EMAIL,
    telephone: SCHOOL_PHONE_DISPLAY,
    address: {
      "@type": "PostalAddress",
      streetAddress: dict.site.address,
      addressLocality: lang === "ar" ? "مدينة نصر، القاهرة" : "Nasr City, Cairo",
      addressCountry: "EG",
    },
    openingHours: "Su-Th 08:00-15:00",
  };

  return (
    <html
      lang={lang}
      dir={dirForLocale(lang)}
      className={`${inter.variable} ${cairo.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem('school-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`}
        </Script>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schoolJsonLd).replaceAll("<", "\\u003c"),
          }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:start-3 focus:z-[60] focus:rounded-full focus:bg-amber-500 focus:px-4 focus:py-2 focus:font-bold focus:text-stone-950"
        >
          {dict.common.skipToContent}
        </a>
        <SiteChrome
          header={<SiteHeader lang={lang} dict={dict} />}
          footer={<SiteFooter lang={lang} dict={dict} />}
        >
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
