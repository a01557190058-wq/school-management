# Deployment guide — Vercel

Production architecture:

```
Browser ──► Vercel (Next.js 16, serverless functions)
              ├─► PostgreSQL (Neon recommended — pooled runtime URL)
              ├─► Vercel Blob (private store, admission documents)
              └─► SMTP provider (Resend / Postmark / SES…) for confirmation emails
```

The app is a single Next.js project: public site, `/admin` staff area, API routes
and Server Actions all deploy together. Admin routes and actions are
session-guarded per role (see README “Admin dashboard”).

---

## 1. Create the database (Neon)

1. Create a Neon project (or Supabase Postgres) and copy two connection strings:
   - **Pooled** (`-pooler` host) → runtime `DATABASE_URL` on Vercel. Append
     `?pgbouncer=true&connection_limit=1` for serverless pooling.
   - **Direct/unpooled** → used only to run migrations from your machine/CI.
2. Apply migrations against the **direct** URL:

   ```bash
   DATABASE_URL="postgres://…direct…" npm run db:deploy
   ```

   (On Windows PowerShell set `$env:DATABASE_URL` first.) This creates all
   tables including `school_settings` and the CHECK constraints.

## 2. Create a Blob store (document uploads)

Admission document uploads need durable private storage — the Vercel
filesystem is ephemeral/read-only outside `/tmp`.

1. In Vercel: your project → **Storage → Create → Blob**. Naming it injects
   `BLOB_READ_WRITE_TOKEN` into the project env automatically.
2. The app uploads with `access: "private"`; staff access to files is a
   future authorized streaming route (URLs in `Document.fileUrl` are private
   blob URLs — never share them publicly).

Without the token the app falls back to local `./uploads` (self-hosted dev only).

## 3. Email (SMTP)

Create an account with a transactional provider and put its SMTP credentials in
env (see table below). Without `SMTP_HOST`, confirmation emails are rendered
and logged (`dev-log` channel) but **not delivered**.

## 4. Environment variables (Vercel → Settings → Environment Variables)

| Variable | Required | Notes |
|----------|----------|-------|
| `DATABASE_URL` | ✅ | Pooled Neon URL with `?pgbouncer=true&connection_limit=1` |
| `AUTH_SECRET` | ✅ production | `openssl rand -base64 32` — sessions are signed with it; rotating it logs everyone out |
| `NEXT_PUBLIC_SITE_URL` | ✅ | Canonical URL, e.g. `https://www.alnoor-school.edu.eg` (SEO, sitemap, email links) |
| `BLOB_READ_WRITE_TOKEN` | ✅ for uploads | Injected by the Blob store |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | For email | From your provider; `SMTP_PORT=587`, `SMTP_SECURE=false` typically |
| `EMAIL_FROM` | For email | e.g. `Al-Noor Modern School <noreply@alnoor.edu.eg>` (domain must be verified with the provider) |
| `NEXT_PUBLIC_APP_NAME` | Optional | Display name fallback |

Apply secrets to **Production** (and Preview only if previews get their own DB —
never point previews at the production database).

## 5. Deploy on Vercel

1. Import the Git repository. Framework preset: **Next.js** (auto-detected).
   - Root directory: repo root · Build command: `next build` (default) ·
     Install: `npm install` · Node: 20.x+ (set in Project Settings → General, or `.nvmrc`).
2. Migrations are run **separately** (step 1) — do not bake `prisma migrate
   deploy` into the build unless your build environment has the direct URL;
   if you prefer one-step deploys, set the Build Command to
   `prisma migrate deploy && next build` with the direct URL available at build time.
3. Add your custom domain (Vercel → Domains) and set `NEXT_PUBLIC_SITE_URL` to
   it, then redeploy. HTTPS is automatic; HSTS + CSP headers ship from
   `next.config.ts`.

## 6. First admin & demo data (important)

`npm run db:seed` creates demo classes/students **and demo logins with the
password `School123!`**. For a real launch:

1. Run the seed once against production from a trusted machine (direct URL), **or**
   create only a `users` row for the real admin with a bcrypt hash.
2. Sign in as `admin@school.local`, change its password on the Settings page.
3. Deactivate the other demo accounts (Prisma Studio or SQL):

   ```sql
   UPDATE users SET "isActive" = false
   WHERE email IN ('teacher@school.local','guardian@school.local','student@school.local');
   ```

4. Remove/rename demo students/classes you don’t need, or start from a clean DB
   with migrations only and create the first admin by SQL:

   ```sql
   INSERT INTO users (id, email, "passwordHash", role, "fullName", "sessionVersion", "isActive", "createdAt", "updatedAt")
   VALUES ('admin-1', 'you@school.edu.eg', '<bcrypt hash>', 'ADMIN', 'Administrator', 0, true, now(), now());
   ```

   Generate the hash locally: `npx tsx -e "import('bcryptjs').then(b=>b.hash('YourPassword',12).then(console.log))"`.

## 7. Post-deploy smoke tests

- [ ] `https://<domain>/` redirects to `/ar`; public pages render in both locales, dark mode toggles.
- [ ] `GET /api/health` → `{"status":"ok","database":"connected"}`.
- [ ] Security headers present: `curl -I https://<domain>/ar | grep -iE "content-security-policy|x-frame|strict-transport"`.
- [ ] `/ar/login`: wrong password shows an error; admin login reaches `/ar/admin`; teacher is denied Settings; guardian gets access-denied.
- [ ] Submit a **test admission** (Apply wizard with one small PDF): application number issued, documents stored (check Blob store), confirmation email arrives (or `[email:dev-log]` in function logs if SMTP unset), status trackable at `/ar/track`.
- [ ] Settings → close admissions → public form shows the closed banner; reopen.
- [ ] Admin students export (CSV + Excel) downloads with a student session; unauthenticated returns 401.

## 8. Updating & rollback

- **Updates**: push → run `db:deploy` (direct URL) → deploy on Vercel. Prefer
  expand/contract migrations (additive first, deploy, then remove columns later)
  so old code keeps working during rollout.
- **Rollback**: Vercel → Deployments → Promote previous deployment. DB
  migrations are not auto-reverted — keep them backward-compatible or restore
  from Neon point-in-time backup.
- **Backups**: enable Neon point-in-time recovery; test a restore before launch
  (see checklist). Blob objects are versioned by the store; export key data
  (students/applications CSV) on a schedule.

## 9. Monitoring

- Vercel → Observability/logs: watch `/api/auth/login` failures (rate limiter
  redirects as `?error=ratelimited`), `[apply]`/`[track]` errors, and email
  failures (audit rows record `email: dev-log|failed|skipped-no-email`).
- Point an uptime monitor at `/api/health` every 1–5 minutes.
- Review the in-app **Audit log** weekly for unexpected deletions/settings changes.
