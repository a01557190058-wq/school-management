import { NextResponse, connection } from "next/server";
import { hasLocale } from "@/i18n/config";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, SESSION_COOKIE } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/csrf";

/** POST /api/auth/logout (form: lang) — revokes all sessions for the user and clears the cookie. */
export async function POST(request: Request) {
  await connection();
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const formData = await request.formData().catch(() => null);
  const langRaw = String(formData?.get("lang") ?? "ar");
  const lang = hasLocale(langRaw) ? langRaw : "ar";

  const user = await getCurrentUser().catch(() => null);
  if (user) {
    await writeAuditLog({
      actorId: user.id,
      action: "LOGOUT",
      entityType: "User",
      entityId: user.id,
    }).catch(() => undefined);
    // Revoke every outstanding token for this user, not just this browser.
    await prisma.user
      .update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } })
      .catch(() => undefined);
  }

  const response = NextResponse.redirect(new URL(`/${lang}`, request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
