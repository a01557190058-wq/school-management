# Production checklist

Work through top to bottom before pointing the real domain at this app.
Companion: [DEPLOYMENT.md](./DEPLOYMENT.md).

## Secrets & accounts

- [ ] `AUTH_SECRET` set on Vercel (Production), 32+ random chars, never committed (`openssl rand -base64 32`).
- [ ] `NEXT_PUBLIC_SITE_URL` set to the final https domain; redeployed after changing it.
- [ ] Admin password changed from the seed value; demo teacher/guardian/student accounts deactivated (see DEPLOYMENT §6).
- [ ] No `.env` file committed (`git status` clean; `.env*` is gitignored except `.env.example`).
- [ ] SMTP credentials are provider-issued app passwords; `EMAIL_FROM` domain verified with the provider; test email received.
- [ ] Database user is least-privilege (no superuser credentials in app env).

## Security

- [ ] Login requires a valid account; 5 failed attempts per IP+email in 15 min → rate-limited message.
- [ ] Teacher session: Settings/Audit/Grades/Classes/Years/Announcements show access-denied; export returns 401; delete/import actions reject.
- [ ] Guardian/student session: `/admin` shows access-denied; public tracking still works.
- [ ] Password change revokes other sessions (old cookie → redirected to login).
- [ ] Security headers verified with `curl -I`: CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy.
- [ ] Admission upload rejects `.exe`/wrong-magic-byte files and files >5 MB; uploads live in a **private** Blob store (local `./uploads` only for dev).
- [ ] TLS everywhere (Vercel automatic); database connection uses SSL (`sslmode=require` in the Neon URL if your provider needs it).
- [ ] Edge/WAF rate limiting considered for `/api/auth/login` and `/ar/apply` (in-app in-memory limits are per-instance on serverless).
- [ ] `npm audit` reviewed; criticals patched (`npm audit fix` + re-test).

## Data & backups

- [ ] Migrations applied to production (`npm run db:deploy` with the direct URL) — 5 migrations present.
- [ ] Point-in-time recovery / scheduled backups enabled and a restore has been **tested once**.
- [ ] Seed/demo data decision made (kept, renamed, or wiped) and demo logins disabled.
- [ ] Blob store lifecycle/retention reviewed; admission documents are not publicly reachable by URL guessing (private access).

## Functional smoke tests

- [ ] Public site AR + EN: home, about, stages, news, contact render; dark mode toggle persists after reload.
- [ ] Apply wizard: all 3 steps validate; submit with a PDF → number issued, email received, documents listed in admin application detail.
- [ ] `/track`: correct number+phone shows status timeline; wrong phone shows generic not-found; rapid repeated lookups get rate-limited.
- [ ] Settings: closing admissions shows the public closed banner and blocks submissions; reopening restores them.
- [ ] Admin dashboard: stat cards and both charts match spot-checked counts.
- [ ] Students: create/edit/soft-delete/restore, class assignment, CSV+Excel export, and a 3-row import (check create/update/error counts).
- [ ] Applications: accept with notes → convert to student (student profile linked); re-convert is a no-op.
- [ ] Grades/Classes/Years/Announcements: create, edit, delete (in-use delete blocked with message); new announcement appears on public `/announcements`.

## Accessibility & performance

- [ ] Keyboard-only pass: login, navigation, apply wizard, student form are fully operable; focus is visible.
- [ ] Screen-reader spot check: skip-link, sidebar labels, chart value labels, form errors are announced (`role="alert"`).
- [ ] Mobile pass (390px): sidebar drawer, tables, wizard steps, touch targets ≥ 44px.
- [ ] Lighthouse (mobile) on `/ar`: Performance/Accessibility ≥ 90 target; no layout shift on webfonts.
- [ ] Vercel Analytics/Speed Insights (or equivalent) enabled, if desired.

## Operations

- [ ] Uptime monitor on `/api/health` (1–5 min).
- [ ] Log review habit: Vercel function logs for `[apply]`, `[track]`, `[auth]` errors; in-app Audit log reviewed weekly.
- [ ] Incident contacts + DB provider/Vercel support access documented for the team.
- [ ] Update procedure rehearsed once: merge → migrate → deploy → smoke test (see DEPLOYMENT §8).
- [ ] Secret rotation calendar noted (AUTH_SECRET, SMTP password, DB password) — rotating `AUTH_SECRET` logs all staff out.

## Sign-off

| Role | Name | Date |
|------|------|------|
| School admin | | |
| Technical owner | | |
