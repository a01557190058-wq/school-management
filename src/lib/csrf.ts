/**
 * Same-origin check for native form POST route handlers (login/logout/
 * change-password). Server Actions get an equivalent Origin check from
 * Next.js itself; these plain route handlers do not, so verify here.
 *
 * Requests without an Origin header (non-browser clients) are allowed —
 * browsers always send Origin on POST form submissions, and SameSite=Lax
 * cookies provide a second layer.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  if (!host) return false;
  return originHost === host;
}
