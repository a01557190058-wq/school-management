import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  verifySessionToken,
  type SessionUser,
} from "@/lib/session-token";

export {
  signSessionToken as signSession,
  verifySessionToken as verifySession,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  type SessionUser,
} from "@/lib/session-token";

/**
 * Resolve the current user from the session cookie, then re-check the DB
 * row (active + matching sessionVersion). Logout and password changes bump
 * sessionVersion, revoking every outstanding token immediately.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const session = await verifySessionToken(token);
    if (!session) return null;

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, email: true, fullName: true, role: true, isActive: true, sessionVersion: true },
    });
    if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) return null;

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };
  } catch {
    // Called outside a request scope (scripts/tests) — treat as anonymous.
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
