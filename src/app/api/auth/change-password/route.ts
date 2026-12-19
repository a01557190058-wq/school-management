import { NextResponse, connection } from "next/server";
import bcrypt from "bcryptjs";
import { hasLocale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser, SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/csrf";
import { rateLimit } from "@/lib/rate-limit";

/**
 * POST /api/auth/change-password (form: lang, currentPassword, newPassword, confirmPassword)
 * Redirects back to the settings page with ?pw=<state> for feedback.
 * On success the sessionVersion is bumped (revoking all other tokens)
 * and a fresh cookie for the new version is issued to this browser.
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  const langRaw = String(formData?.get("lang") ?? "ar");
  const lang = hasLocale(langRaw) ? langRaw : "ar";
  const back = (pw: string, token?: string) => {
    const response = NextResponse.redirect(
      new URL(`/${lang}/admin/settings?pw=${pw}`, request.url),
    );
    if (token) {
      response.cookies.set(SESSION_COOKIE, token, {
        ...sessionCookieOptions(),
        secure:
          process.env.NODE_ENV === "production" ||
          request.headers.get("x-forwarded-proto") === "https",
      });
    }
    return response;
  };

  const user = await getCurrentUser().catch(() => null);
  if (!user || !formData) {
    return NextResponse.redirect(new URL(`/${lang}/login`, request.url));
  }

  if (!rateLimit(`pwchange:${user.id}`, 5, 15 * 60 * 1000).allowed) {
    return back("ratelimited");
  }

  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (next !== confirm) return back("mismatch");
  if (next.length < 8) return back("short");

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!record) return NextResponse.redirect(new URL(`/${lang}/login`, request.url));

  const ok = await bcrypt.compare(current, record.passwordHash).catch(() => false);
  if (!ok) return back("invalid");

  const passwordHash = await bcrypt.hash(next, 12);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, sessionVersion: { increment: 1 } },
    select: { sessionVersion: true },
  });
  await writeAuditLog({
    actorId: user.id,
    action: "UPDATE",
    entityType: "User",
    entityId: user.id,
    newValues: { passwordChanged: true },
  }).catch(() => undefined);

  const token = await signSession({ ...user, sessionVersion: updated.sessionVersion });
  return back("saved", token);
}
