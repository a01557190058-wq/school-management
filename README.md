# School Management

Foundation for a school management web app built with **Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Prisma 6 · PostgreSQL**, with **Arabic RTL + English LTR** internationalisation.

> This repo contains the foundation (database schema, seed data, i18n routing) **plus the public school website** (Home, About, Stages, News, Contact, Apply). Authentication, file uploads and staff CRUD screens are the next layer (see [Roadmap](#roadmap)).

## Quick start

Prerequisites: Node 20+ and Docker (for local PostgreSQL). No Docker? Use any PostgreSQL 16 and adjust `DATABASE_URL` — but the cluster **must use UTF8 encoding** (the Docker image defaults to it): Arabic text fails to insert into a `WIN1252`/SQL_ASCII cluster, so initialise one with `initdb --encoding=UTF8`.

```bash
cp .env.example .env          # Windows: copy .env.example .env

docker compose up -d          # PostgreSQL on localhost:5432
npm install

npm run db:deploy             # apply prisma/migrations/* (or: npm run db:migrate in dev)
npm run db:seed               # demo users, grades, classes, students, applications, …
npm run dev                   # http://localhost:3000  → redirects to /ar (or /en by Accept-Language)
```

Health check: `GET /api/health` → `{ status: "ok", database: "connected" }` once the DB is up.

### Demo accounts (seed)

All seeded with password **`School123!`** (bcrypt-hashed in the DB). Dev only — change/disable these accounts before real use. Sign in at `/[lang]/login` (see “Admin dashboard” below).

| Email                  | Role     | Linked profile        |
|------------------------|----------|-----------------------|
| `admin@school.local`   | ADMIN    | —                     |
| `teacher@school.local` | TEACHER  | Homeroom teacher      |
| `guardian@school.local`| GUARDIAN | Guardian Omar Nasser  |
| `student@school.local` | STUDENT  | Student Youssef Omar  |

## Folder structure

```
school-management/
├─ docker-compose.yml            # PostgreSQL 16 for local dev
├─ .env.example                  # copy to .env (DATABASE_URL, …)
├─ prisma/
│  ├─ schema.prisma              # all models & enums (see below)
│  ├─ seed.ts                    # idempotent seed (`npm run db:seed`)
│  └─ migrations/
│     ├─ migration_lock.toml
│     └─ 20261211090000_init/    # initial migration (+ hand-written CHECKs)
└─ src/
   ├─ proxy.ts                   # Next 16 "middleware": locale-prefix redirects
   ├─ app/
   │  ├─ api/health/route.ts     # GET /api/health (DB reachability)
   │  ├─ favicon.ico
   │  ├─ robots.ts / sitemap.ts  # SEO: disallow staff routes, list public routes × locales
   │  └─ [lang]/                 # ← root layout lives here so <html lang dir> can vary
   │     ├─ layout.tsx           # html lang/dir, fonts (Inter + Cairo), SEO metadata + JSON-LD, header/footer
   │     ├─ globals.css          # Tailwind v4 theme, reveal/float animations, reduced-motion
   │     ├─ page.tsx             # public Home (hero, stats, stages, why-us, steps, news, testimonials)
   │     ├─ about/page.tsx       # story, mission/vision/values, principal, timeline, facilities
   │     ├─ stages/page.tsx      # Elementary / Middle / Secondary detail sections
   │     ├─ news/page.tsx        # featured story + news grid
   │     ├─ contact/page.tsx     # info cards, hours, map/directions, message form
   │     ├─ apply/page.tsx       # public admissions form (+ steps/documents sidebar)
   │     ├─ apply/actions.ts     # Server Action: validated Application creation
   │     ├─ dashboard/page.tsx   # staff placeholder stat cards
   │     ├─ students/page.tsx    # staff placeholder (feature layer: src/features/students)
   │     ├─ applications/page.tsx
   │     ├─ announcements/page.tsx
   │     └─ not-found.tsx
   ├─ i18n/
   │  ├─ config.ts               # locales = ["ar","en"], default "ar", RTL list
   │  ├─ dictionaries.ts         # getDictionary(locale); en.json is the source type
   │  └─ dictionaries/{ar,en}.json
   ├─ components/
   │  ├─ layout/                 # SiteHeader (sticky, mobile menu), SiteFooter, LocaleSwitcher (client)
   │  ├─ public/                 # PageHero, CtaBanner, StageCard, NewsCard, ContactForm, ApplicationWizard, TrackForm
   │  └─ ui/                     # Reveal/CountUp (animations), SectionHeading, Buttons (ApplyButton), icons, …
   ├─ features/                  # per-domain notes/next steps (students, admissions, …)
   └─ lib/
      ├─ prisma.ts               # PrismaClient singleton
      ├─ env.ts                  # zod-validated server env (lazy)
      ├─ audit.ts                # writeAuditLog() helper
      ├─ seo.ts                  # buildPageMetadata(): canonical, hreflang, OG/Twitter
      ├─ site.ts                 # SITE_URL, phone/email/WhatsApp, socials, map links
      └─ utils.ts                # cn(), formatDate(locale)
```

Conventions that keep i18n/RTL correct everywhere:

- Always use Tailwind **logical** utilities: `ms-`/`me-` (margin-inline), `ps-`/`pe-`, `start-`/`end-`, `text-start` — never `ml-`/`mr-`/`left-` for layout.
- Pick bilingual columns by locale in the UI layer, e.g. `lang === "ar" ? student.fullNameAr : student.fullNameEn`.
- Pages stay thin: resolve `lang` from `params`, load the dictionary, then call a `src/features/<domain>` helper for data.

## i18n: Arabic RTL + English

- Locales: `ar` (default, `dir="rtl"`) and `en` (`dir="ltr"`), configured in `src/i18n/config.ts`.
- `src/proxy.ts` (Next.js 16 renamed Middleware → Proxy) redirects un-prefixed paths to `/<locale>/…`, choosing the locale from `Accept-Language` when supported, otherwise `ar`. API/static/file paths are excluded by the matcher.
- The root layout is `src/app/[lang]/layout.tsx` so it can render `<html lang="ar" dir="rtl">` / `<html lang="en" dir="ltr">` and load Inter (Latin) + Cairo (Arabic).
- Translations are JSON dictionaries (`src/i18n/dictionaries/{ar,en}.json`); `en.json` defines the `Dictionary` type and Arabic is cast to it, so a key missing in Arabic is a type error. `LocaleSwitcher` swaps the prefix and keeps the current path.

## Data model & relationships

`prisma/schema.prisma` — 10 requested models plus the explicit `StudentGuardian` join model. Tables are `@@map`ped to snake_case; IDs are cuid strings.

```mermaid
erDiagram
    User ||--o{ Class : "homeroomTeacher"
    User ||--o{ Announcement : "author"
    User ||--o{ Application : "reviewedBy"
    User ||--o{ Document : "uploadedBy"
    User ||--o{ AuditLog : "actor"
    User ||--o| Guardian : "portal login (optional)"
    User ||--o| Student : "portal login (optional)"
    AcademicYear ||--o{ Class : "has"
    AcademicYear ||--o{ Application : "for"
    Grade ||--o{ Class : "section of"
    Grade ||--o{ Application : "desired"
    Class ||--o{ Student : "enrolled in"
    Guardian ||--o{ StudentGuardian : "guardian of"
    Student ||--o{ StudentGuardian : "child of"
    Guardian ||--o{ Application : "submitted"
    Application ||--o| Student : "becomes (ENROLLED)"
    Student ||--o{ Document : "owns"
    Guardian ||--o{ Document : "owns"
    Application ||--o{ Document : "owns"
    User ||--o{ Document : "owns"
    Class ||--o{ Announcement : "targeted at"
    Grade ||--o{ Announcement : "targeted at"
    AcademicYear ||--o{ Announcement : "targeted at"
```

### Model by model

| Model | Purpose | Key fields / notes |
|-------|---------|--------------------|
| **User** | Login account | `email` unique, `passwordHash` (bcrypt), `role` enum `ADMIN / TEACHER / GUARDIAN / STUDENT`, preferred `locale` (`AR` default). Optional 1:1 profiles: a GUARDIAN user may link to a `Guardian`, a STUDENT user to a `Student`. Also homeroom teacher, announcement author, application reviewer, document uploader, audit actor. |
| **AcademicYear** | School year, e.g. `2026-2027` | `name` unique, `startsAt`/`endsAt` dates, `status` (`UPCOMING/ACTIVE/COMPLETED`), `isCurrent` — exactly one current year (rollover must be transactional in the service layer). |
| **Grade** | Reusable curriculum level 1–12 | `level` unique (DB CHECK 1–12), bilingual `nameEn/nameAr`, `stage` (`ELEMENTARY/MIDDLE/SECONDARY`). **Not** tied to a year — reused every year. |
| **Class** | One section in one year, e.g. `5-A` in 2026-2027 | FKs to `Grade` + `AcademicYear` (unique together with `name`), optional `homeroomTeacher` (a TEACHER `User`), `capacity`, `room`. |
| **Guardian** | Parent / legal guardian | Bilingual name, unique `phone`, optional unique `email`, optional 1:1 portal `User`. Many-to-many to students via the join model. |
| **StudentGuardian** | Link: student ↔ guardian | Composite PK, `relationship` (`FATHER/MOTHER/GUARDIAN/OTHER`), `isPrimary` flag (the default contact). Cascade-deletes with either side. |
| **Student** | Enrolled learner | Unique `studentCode` (`STU-2026-0001`), bilingual name, `dateOfBirth`, `gender`, `status` (`ACTIVE/SUSPENDED/ON_LEAVE/GRADUATED/WITHDRAWN`). `classId` nullable (accepted ≠ placed yet), optional portal `User`, optional `applicationId` back to the admission that created them. |
| **Application** | Admission request | Unique `applicationNumber`, applicant bilingual name + DOB, `desiredGradeId`, `academicYearId`, optional submitting `guardianId`, `status` pipeline `DRAFT → SUBMITTED → UNDER_REVIEW → ACCEPTED/REJECTED/WAITLISTED → ENROLLED/WITHDRAWN`, `reviewedById/reviewedAt/decisionNotes`. On `ENROLLED` a `Student` is created with `applicationId` set (1:1). |
| **Document** | Stored file metadata | `fileName`, `fileUrl` (storage path/key — never blobs in Postgres), `mimeType`, `sizeBytes`, `type` enum. `uploadedById` is nullable (`null` for unauthenticated public uploads; `20261212090000_document_uploader_optional`). **Exactly one owner FK** — `studentId` XOR `guardianId` XOR `applicationId` XOR `userId` — enforced by a CHECK constraint in the initial migration (plus service-layer validation). Owner deletes cascade to its documents. |
| **Announcement** | Bilingual notice | `titleEn/titleAr`, `bodyEn/bodyAr`, `audience` (`ALL/STUDENTS/GUARDIANS/TEACHERS/ADMINS`), `priority`, `isPinned`, `publishedAt/expiresAt`, required `author`. Optional layered targeting: `academicYearId` → `gradeId` → `classId` (most specific wins). |
| **AuditLog** | Append-only trail | Nullable `actorId` (SetNull so history survives user deletion), `action` enum, free-form `entityType`/`entityId` strings (audits any model), `oldValues`/`newValues` as `JsonB`, IP/user-agent. No `updatedAt` — write once via `src/lib/audit.ts`. |

Delete behaviour is deliberate: structural parents (`Grade`, `AcademicYear`) use `Restrict` so history can't vanish silently; optional links (`reviewer`, `homeroomTeacher`, application guardian, targets) use `SetNull`; owned rows (documents, guardian links) `Cascade`.

### Seed data (`prisma/seed.ts`, idempotent)

- Academic years `2025-2026` (COMPLETED), `2026-2027` (ACTIVE, current) and `2027-2028` (UPCOMING — the intake the public Apply form submits into).
- Grades 1–12 with English/Arabic names and stages.
- Classes for 2026-2027: `1-A`, `5-A`, `5-B`, `6-A` (Layla Haddad as homeroom teacher).
- The four demo users above; guardians Omar Nasser (linked to the GUARDIAN login) and Mona Salem.
- Applications `APP-2026-0001…0006` covering ENROLLED ×3, UNDER_REVIEW, SUBMITTED, REJECTED; students `STU-2026-0001…0004` placed in classes and linked to primary guardians.
- Placeholder documents under `/seed/documents/…` (one per owner type), 3 bilingual announcements (pinned welcome, Grade 5-A trip targeted at guardians, admissions), and 3 audit-log entries.

Re-running the seed refreshes rows by their unique keys instead of duplicating them.

## Public website

Arabic-first (default locale `ar`, RTL) marketing pages for **Al-Noor Modern School** (Nasr City, Cairo), fully responsive with scroll-reveal/floating animations (disabled under `prefers-reduced-motion`), and a prominent gold **Apply Now** button in the header, mobile menu, hero, stages and footer:

| Route | Page |
|-------|------|
| `/[lang]` | Home — hero, animated stats, stage cards, why-us, admissions steps, latest news, testimonials, CTA |
| `/[lang]/about` | Story, mission/vision/values, principal message, timeline, facilities |
| `/[lang]/stages` | Elementary (1–6), Middle (7–9), Secondary (10–12) detail sections — each CTA pre-fills the Apply form grade |
| `/[lang]/news` | Featured story + news grid (content in dictionaries; can later be backed by the `Announcement` model) |
| `/[lang]/contact` | Address/phone/email/hours cards, WhatsApp, Google Maps directions, message form (front-end only for now) |
| `/[lang]/apply` | **Multi-step admission wizard** — ① Student information → ② Guardian information → ③ Documents (upload, PDF/JPG/PNG ≤5 MB ×5, per-file type), with progress bar/stepper (`ApplicationWizard`), per-step + server-side Zod validation from the shared `src/lib/validation/application.ts`, sequential application numbers (`APP-2027-0001`, …), and a bilingual confirmation email via Nodemailer (`src/lib/email.ts`; without `SMTP_*` env it renders to a dev-log channel). Files land in `./uploads/applications/<id>/` (outside the web root, gitignored) with matching `Document` rows. |
| `/[lang]/apply/confirmation?number=…&phone=…` | Confirmation page (noindex): verifies number+phone, then shows application number, student/grade/year/status, documents received, email note and next steps |
| `/[lang]/track` | Status tracking: enter application number + guardian phone (formatting-tolerant) to see a status timeline (Submitted → Under Review → Accepted → Enrolled, or Rejected/Waitlisted), submission details and uploaded documents. Wrong phone and wrong number return the same generic "not found". |

SEO: per-page canonical + `hreflang` alternates, Open Graph/Twitter cards, keywords, `robots.ts` (staff routes disallowed), `sitemap.ts` (public routes × locales), and School JSON-LD in the root layout. Set `NEXT_PUBLIC_SITE_URL` to the production domain.

Design: teal + amber on warm off-white, Cairo (Arabic) + Inter (Latin) fonts, CSS-gradient hero artwork (no external images), inline SVG icons from `src/components/ui/icons.tsx`, and logical Tailwind utilities throughout so RTL/LTR share the same markup.

## Student Management module (staff)

Staff screens under `/[lang]/admin` (session-guarded; see “Admin dashboard” below):

| Route | What it does |
|-------|--------------|
| `/students` | Search (name/code/phone/email), filter by status/grade/class, show-deleted toggle, pagination (10/page), Add / Import buttons, Export CSV/Excel for the current filters, View/Edit/Delete per row |
| `/students/new`, `/students/[id]/edit` | Create/edit form (`StudentForm`): bilingual names, DOB, gender, status, contacts, address, class assignment, and dynamic guardian rows (existing guardian picker or inline new guardian, relationship + primary flag). Student code auto-generates (`STU-<year>-0001`) when left blank; duplicates are rejected |
| `/students/[id]` | Profile: details + age, enrollment (class/grade/year/homeroom teacher), **quick class assignment**, guardians, student + admission documents, origin application, recent audit entries. Deleted students show a banner with Restore |
| `/students/import` | CSV/Excel import (template download included): upserts by student code, auto-generates blank codes, links primary guardian by phone, assigns class by grade/class/year, per-row error report (`students/import/actions.ts`) |
| `/applications` + `/applications/[id]` | Admissions inbox: status/search filters, detail page with applicant/guardian/documents, status updates with decision notes, and **Convert to student** for accepted applications (optional initial class; creates the Student, links the guardian, marks the application `ENROLLED` — all in one transaction, idempotent) |
| `/audit-logs` | Global audit trail: filter by entity type/action, actor, before/after JSON details, links through to the student/application record |

Server actions live in `students/actions.ts` and `applications/actions.ts` and write `AuditLog` rows (CREATE/UPDATE/DELETE/STATUS_CHANGE) inside the same transaction as each mutation. **Soft delete**: `Student.deletedAt` hides records from the list/export/import lookups; restore from the profile or the deleted list. Export (`GET /api/students/export?lang=&format=csv|xlsx&q=&status=&classId=&gradeId=`, header-only with `template=1`) emits the same columns the importer accepts, so exports round-trip. Shared Zod schemas live in `src/lib/validation/student.ts`; list/profile queries in `src/lib/students.ts`.

## Admin dashboard

Authenticated staff area under `/[lang]/admin/**` with its own collapsible-sidebar shell (no public header/footer), dark/light mode (class-based, persisted in `localStorage`, applied pre-hydration), and role-based access enforced in the admin layout **and** every server action/route (sidebar visibility is only UX):

| Role | Access |
|------|--------|
| `ADMIN` | Everything: dashboard, students (incl. delete/import/export), applications (review + convert), grades/classes/years/announcements management, audit log, settings |
| `TEACHER` | Dashboard, students view/create/edit + class assignment, applications view-only |
| `GUARDIAN` / `STUDENT` | No admin access — shown an access-denied page (public site + `/track` remain theirs) |

- **Login** (`/[lang]/login`, native form → `POST /api/auth/login`): bcrypt password check, `lastLoginAt`, LOGIN audit entry, then a signed JWT session (`jose`, HS256) in an httpOnly `school_session` cookie (7 days, `SameSite=Lax`, `Secure` in production). **`AUTH_SECRET` is required in production.** Logout (`POST /api/auth/logout`) clears it; password change lives on the Settings page (`POST /api/auth/change-password`, bcrypt re-hash + audit). Seed logins: see Quick start — change them after first sign-in.
- **Dashboard** (`/admin`): stat cards (active students, applications total/pending/accepted, teachers, guardians, classes, published announcements), applications-per-week bar chart (last 12 weeks), students-per-grade bars, recent applications + recent audit activity, quick actions.
- **Management pages**: Grades, Classes (with enrolled/capacity counts), Academic Years (exactly one `isCurrent`, enforced transactionally), Announcements (bilingual, audience/priority/pinned/targeting — published `ALL` announcements now render on the public `/announcements` page). Deletes blocked with an “in use” message when dependent rows exist; every mutation is audited with the signed-in user as actor.
- **Settings** (`/admin/settings`): singleton `SchoolSetting` row — admissions open/closed (the public Apply form checks it and shows a closed banner), application deadline, support contacts, confirmation-email toggle (respected by the apply action) — plus your own password change.
- Staff modules moved under `/admin` (`/admin/students`, `/admin/applications`, `/admin/audit-logs`); old URLs redirect in `next.config.ts`. Sidebar collapse persists in a cookie; on mobile it becomes a slide-over drawer.

## Deployment (Vercel)

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for the full Vercel guide (Neon PostgreSQL, private Blob uploads, SMTP, env vars, migrations, first-admin provisioning) and **[docs/PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md)** for the pre-launch security/functional/accessibility checklist. Security headers (CSP, HSTS, frame/nosniff/referrer/permissions policies) ship from `next.config.ts`; login/apply/track/change-password endpoints are rate-limited in-app (add edge/WAF limiting for hard guarantees on serverless).

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Next.js dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `docker compose up -d` | Local PostgreSQL 16 |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:migrate` | Create + apply a dev migration from schema changes |
| `npm run db:seed` | Seed demo data (also wired as Prisma's `seed`) |
| `npm run db:studio` | Prisma Studio UI |
| `npm run db:reset` | ⚠ Drop DB, re-run migrations (no seed) |

## Notes & decisions

- **Prisma pinned to v6**: v6 keeps `datasource url = env(...)` in `schema.prisma`. Upgrading to Prisma 7+ requires moving config to a `prisma.config.ts` and removing the `package.json#prisma` seed key (it already warns as deprecated in 6.19).
- **i18n without a library**: dictionaries + `src/proxy.ts` follow the pattern in Next's own i18n guide (`node_modules/next/dist/docs/app/guides/internationalization.md`). Swap in `next-intl` later if you need ICU messages/pluralisation — the `[lang]` structure stays the same.
- **Auth**: bcrypt + signed JWT session cookie with per-user `sessionVersion` revocation (logout/password-change invalidate all tokens), role matrix in `src/lib/permissions.ts` enforced in the admin layout and every staff action/route. `src/proxy.ts` remains locale-only by design. In-app rate limiting covers login/apply/track/password-change (per-instance on serverless — add edge/WAF limiting for hard guarantees). See `docs/DEPLOYMENT.md`.
- **Hand-written migration CHECKs** (document single-owner, grade level 1–12, year date order, positive capacity) live at the end of `20261211090000_init/migration.sql`; Prisma may report drift for them — keep them when recreating tables.
- Public pages render from the i18n dictionaries (no DB queries), so `npm run build` passes before PostgreSQL is started. The **Apply wizard and tracking lookup are the exceptions**: Server Actions that need the migrated/seeded DB; without it they show the phone/email fallback / generic not-found message. The contact form is front-end only — wire it to an endpoint/CRM before production.
- **Email**: `src/lib/email.ts` delivers via SMTP when `SMTP_HOST` is set (see `.env.example`), otherwise it renders through a JSON transport and logs a `[email:dev-log]` line — submissions still succeed, and the audit row records the channel used (`smtp` / `dev-log` / `failed` / `skipped-no-email`). Add edge rate-limiting before exposing the public apply/track endpoints to real traffic (application numbers are sequential by design; the phone number is the second factor).

## Roadmap

1. Password-reset email flow (forgot-password) and edge rate-limiting (Upstash/WAF) for the public auth/apply/track endpoints. *(Login + RBAC already built — see “Admin dashboard”.)*
2. Guardians/classes management screens and academic-year rollover (move students, flip `isCurrent` in one transaction). *(Student CRUD, profile, class assignment, import/export and the admissions inbox with application→student conversion are already built — see “Student Management module” above.)*
3. Wire `reviewedBy` to the signed-in staff user once auth exists (status transitions and conversion already write audit entries).
4. Staff-side document viewer/download for admission uploads (public upload to local `./uploads` already works; move to S3-compatible storage + authorized streaming route next).
5. Announcement feed filtered by audience/target; dashboard cards wired to real counts.
