import { NextResponse, connection } from "next/server";
import bcrypt from "bcryptjs";
import { hasLocale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { isStaffRole } from "@/lib/permissions";
import { isSameOriginRequest } from "@/lib/csrf";
import { clientIpFromRequest, clearRateLimit, rateLimit } from "@/lib/rate-limit";

// Compared against when the account does not exist, so response timing
// does not reveal whether an email is registered.
const DUMMY_HASH = bcrypt.hashSync("timing-equalisation-dummy-password", 12);

/**
 * POST /api/auth/login (form: email, password, lang, next)
 * Native form post so login works without client JS. On failure it
 * redirects back to the localized login page with ?error=invalid
 * (?error=ratelimited after 5 failed attempts / 15 min per IP+email).
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  const langRaw = String(formData?.get("lang") ?? "ar");
  const lang = hasLocale(langRaw) ? langRaw : "ar";
  const nextRaw = String(formData?.get("next") ?? "");
  const safeNext =
    nextRaw.startsWith(`/${lang}/`) && !nextRaw.startsWith("//")
      ? nextRaw
      : `/${lang}/admin`;

  const fail = (error: "invalid" | "ratelimited" = "invalid") =>
    NextResponse.redirect(
      new URL(`/${lang}/login?error=${error}&next=${encodeURIComponent(safeNext)}`, request.url),
    );

  if (!formData) return fail();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return fail();

  const rateKey = `login:${clientIpFromRequest(request)}:${email}`;
  const limit = rateLimit(rateKey, 5, 15 * 60 * 1000);
  if (!limit.allowed) return fail("ratelimited");

  const user = await prisma.user.findUnique({ where: { email } }).catch(() => null);
  const passwordOk = await bcrypt
    .compare(password, user?.passwordHash ?? DUMMY_HASH)
    .catch(() => false);
  if (!user || !user.isActive || !passwordOk) return fail();

  clearRateLimit(rateKey);

  try {
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAuditLog({
      actorId: user.id,
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      newValues: { via: "password" },
    });
  } catch {
    // Best-effort bookkeeping; login itself already succeeded.
  }

  const destination = isStaffRole(user.role) ? safeNext : `/${lang}`;
  const response = NextResponse.redirect(new URL(destination, request.url));
  const token = await signSession({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    sessionVersion: user.sessionVersion,
  });
  response.cookies.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    secure:
      process.env.NODE_ENV === "production" ||
      request.headers.get("x-forwarded-proto") === "https",
  });
  return response;
}
