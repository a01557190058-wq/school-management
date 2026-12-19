import { createHash } from "node:crypto";

/**
 * Fixed-window in-memory rate limiter (per server instance).
 *
 * Suitable as a first line of defence for login/apply/track endpoints.
 * On Vercel each instance has its own counter, so for hard guarantees
 * front it with an edge/WAF limiter (e.g. Vercel Firewall or Upstash
 * Ratelimit) — see docs/PRODUCTION_CHECKLIST.md.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimits = globalThis as unknown as { __rateLimitBuckets?: Map<string, Bucket> };
const buckets = (globalForLimits.__rateLimitBuckets ??= new Map<string, Bucket>());

function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Registers one hit and reports whether it is within `limit` per window. */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const hashed = hashKey(key);
  const now = Date.now();

  if (buckets.size > 10000) {
    for (const [k, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(hashed);
  if (!existing || existing.resetAt <= now) {
    buckets.set(hashed, { count: 1, resetAt: now + windowMs });
    return { allowed: limit >= 1, remaining: Math.max(limit - 1, 0), retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(limit - existing.count, 0),
    retryAfterSeconds: Math.max(Math.ceil((existing.resetAt - now) / 1000), 1),
  };
}

export function clearRateLimit(key: string): void {
  buckets.delete(hashKey(key));
}

/** Best-effort client IP from a Request (proxy headers first). */
export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

/** Client IP for Server Actions (next/headers). */
export async function clientIpFromHeaders(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  } catch {
    return "unknown";
  }
}
