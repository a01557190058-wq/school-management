import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { defaultLocale, hasLocale, locales } from "@/i18n/config";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { isStaffRole } from "@/lib/permissions";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Next.js 16 renamed Middleware to Proxy (see node_modules/next/dist/docs/app/getting-started/proxy.md).
 *
 * Jobs, in order:
 * 1. Locale-prefix every page route — "/" -> "/ar/", "/dashboard" -> "/en/dashboard", …
 * 2. **Admin gate**: /{lang}/admin/** requires a valid staff session
 *    (JWT signature + DB sessionVersion/active/role check). This runs
 *    BEFORE any page rendering, because with streaming/PPR a layout-level
 *    redirect can still let the page segment stream into the response
 *    body. Unauthenticated/revoked → login; guardian/student → home.
 *
 * API routes, static assets and files with an extension are excluded by the matcher.
 */
const localePattern = new RegExp(`^/(${locales.join("|")})(/|$)`);

function preferredLocale(request: NextRequest): (typeof locales)[number] {
  const acceptLanguage = request.headers.get("accept-language") ?? "";
  // Intentionally simple negotiation: first supported language token wins,
  // otherwise fall back to the default locale ("ar").
  for (const token of acceptLanguage.split(",")) {
    const lang = token.trim().split(";")[0]?.split("-")[0]?.toLowerCase();
    if (lang && hasLocale(lang)) return lang;
  }
  return defaultLocale;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segments = pathname.split("/").filter(Boolean);
  const langSegment = segments[0];
  const section = segments[1];

  if (langSegment && hasLocale(langSegment) && section === "admin") {
    const lang = langSegment;
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = token ? await verifySessionToken(token).catch(() => null) : null;

    let role: UserRole | null = null;
    if (session) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: session.id },
          select: { isActive: true, role: true, sessionVersion: true },
        });
        if (user && user.isActive && user.sessionVersion === session.sessionVersion) {
          role = user.role;
        }
      } catch (error) {
        console.error("[proxy] admin session check failed:", error);
      }
    }

    if (!role || !isStaffRole(role)) {
      const url = request.nextUrl.clone();
      if (role) {
        // Authenticated but not staff (guardian/student) — send them home.
        url.pathname = `/${lang}`;
        url.search = "";
      } else {
        url.pathname = `/${lang}/login`;
        url.search = `?next=${encodeURIComponent(`${pathname}${request.nextUrl.search}`)}`;
      }
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  }

  if (localePattern.test(pathname)) return NextResponse.next();

  const locale = preferredLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  // Preserve a trailing-slash-free canonical form; Next handles the rest.
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
