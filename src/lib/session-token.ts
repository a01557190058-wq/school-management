import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";

/**
 * Pure JWT session primitives (no next/headers, no DB) so they can run in
 * both the Node server components/actions and `src/proxy.ts`, where the
 * admin-area gate lives. DB-backed revocation checks stay in lib/auth.ts
 * (server components) and in the proxy's own lookup.
 */
export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  sessionVersion: number;
}

export const SESSION_COOKIE = "school_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const ROLES: ReadonlySet<string> = new Set(["ADMIN", "TEACHER", "GUARDIAN", "STUDENT"]);

let warnedAboutSecret = false;
export function getSessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return new TextEncoder().encode(secret);
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable is required in production");
  }
  if (!warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn("[auth] AUTH_SECRET is not set — using an insecure development fallback. Set AUTH_SECRET in .env.");
  }
  return new TextEncoder().encode("dev-only-insecure-secret-change-me");
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    sv: user.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSessionSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    const role = typeof payload.role === "string" ? payload.role : "";
    if (!payload.sub || !ROLES.has(role)) return null;
    return {
      id: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      fullName: typeof payload.fullName === "string" ? payload.fullName : "",
      role: role as UserRole,
      sessionVersion: typeof payload.sv === "number" ? payload.sv : 0,
    };
  } catch {
    return null;
  }
}
