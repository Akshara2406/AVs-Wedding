# AV's Wedding — wedding planning app

React 19 · TypeScript (strict) · Vite · Supabase (Postgres, Auth, Storage) · installable PWA.

One integrated app covering: **Dashboard & Events**, **Vendors / payments / deliverables / documents**, **Tasks / checklists / comments**,
**Guests / per-event invitations / CSV import & export**, **Budget / expenses / payments** (no double counting),
**Reports (CSV + print/PDF)**, **Settings**, and an **offline-aware PWA**.

> Honest status: items marked ✅ were verified in this build (type-check, lint, unit tests, production build,
> a local Postgres test of the migrations, and a browser walkthrough against a **mock** backend).
> Anything that needs **your** Supabase project or **your** Vercel account is marked ⏳ **pending** — it has not been
> tested against your real project, and the app is **not** claimed to be live or production-ready until you finish the checklist in section 9.

---

## 1. Install (beginner steps)

1. Install **Node.js 20 or newer** from <https://nodejs.org> (LTS).
2. Unzip the project, open a terminal in the folder, then:

```bash
npm install
cp .env.example .env
```

3. Open `.env` and fill in the two values from Supabase → **Project Settings → API**:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-PUBLIC-ANON-OR-PUBLISHABLE-KEY
```

   Use only the public **anon / publishable** key. **Never** use or paste the `service_role` / secret key anywhere in this project.
   (`VITE_SUPABASE_PUBLISHABLE_KEY` is also accepted instead of `VITE_SUPABASE_ANON_KEY`.)

4. Set up the database (section 2), then:

```bash
npm run dev
```

Open the printed address (normally <http://localhost:5173>).

| Command | Purpose |
|---|---|
| `npm run dev` | local dev server |
| `npm run typecheck` | strict TypeScript |
| `npm run lint` | ESLint |
| `npm test` | unit tests (finance rules, CSV) |
| `npm run build` | type-check + production build into `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run icons` | regenerate the PWA icons |

## 2. Database setup (Supabase)

The app expects your existing tables (`events`, `vendors`, `payments`, `expenses`, `tasks`, `guests`, `wedding_members`, `access_requests`, …)
and the helper functions `is_wedding_member()` and `can_edit_wedding()`. The migrations are **additive and idempotent** — they never drop,
rename, truncate or disable RLS, and are safe to run more than once.

**Easiest:** Supabase → **SQL Editor** → New query → paste the whole of `supabase/run_all_migrations.sql` → **Run**.
Read the output: `NOTICE` lines explain anything skipped because of unusual legacy data.

**Or one by one**, in this order (`supabase/migrations/`):

| # | File | What it does |
|---|---|---|
| 1 | `20261208000100_additive_columns.sql` | adds only the missing columns to existing tables (incl. `access_requests.created_at` and `payments.payment_date`, copied from `date` / `paid_on` / `paid_at` if you had one of those) |
| 2 | `20261208000200_new_tables.sql` | creates `wedding_settings`, `category_budgets`, `vendor_documents` if absent |
| 3 | `20261208000300_integrity.sql` | `NOT VALID` check constraints (existing rows untouched), indexes, duplicate-payment-reference index, FK delete behaviour, trigger syncing `expenses.payment_status` |
| 4 | `20261208000400_rls_policies.sql` | table GRANTs for signed-in users (fixes "permission denied for table …"; RLS still decides the rows), RLS on the new tables (read: members, write: editors); existing tables keep your policies — a default set is added only to an existing table that has **no** policy |
| 5 | `20261208000500_storage.sql` | one **private** bucket `wedding-files` (10 MB; pdf/jpg/png/webp/heic) with member-read / editor-write policies |

`supabase/inspect_schema.sql` is a read-only query listing your current columns, policies and constraints — useful before and after.
After running, open the app → **Settings → Database check** to confirm every expected table/column is present.

**Deleting a vendor** also deletes its payments, deliverables, documents and any expense line items linked to it (cascade). The app warns first.

### Access control
Sign-in is by **email one-time code**. A signed-in user who is not in `wedding_members` sees a "waiting for approval" screen and creates an
`access_requests` row; an admin approves it in **Settings → Access requests**. Roles `admin` and `editor` can edit; any other role is read-only
in the UI, and RLS enforces the same rule in the database.

## 3. How money is counted (Budget, Vendors, Reports all use `src/lib/finance.ts`)

* A vendor's **commitment** = its `agreed_amount`.
* Expenses linked to a vendor are **line items inside that contract** (informational) — they are *not* added on top.
* A stand-alone expense counts `actual_amount` if set, otherwise `estimated_amount`.
* Every payment is counted **once**: against its vendor; else the vendor of its linked expense; else its stand-alone expense; else it is "unallocated" (still included in total paid).
* Refunds are negative payments. **Overpaid** is reported separately; **outstanding** never goes below 0.
* Duplicate payment references and payments above the outstanding balance are rejected with clear messages.

## 4. PWA & offline

`public/manifest.webmanifest`, `public/sw.js`, `offline.html` and icons are included. The service worker caches only the **app shell** — never Supabase
requests or private data. Offline you get the shell, an offline banner, and already-loaded data stays visible for that session; saving needs a connection.
Install: Chrome/Edge → install icon in the address bar; Android → menu → *Install app*; iOS Safari → Share → *Add to Home Screen*. PWA install requires HTTPS (Vercel provides it).
Reminders (tasks, payments, deliverables due) appear as a toast — and a browser notification if permitted — **when the app opens**; no email/push is sent.

## 5. Deploy: Supabase + Vercel  ⏳ (needs your accounts)

1. **Supabase:** run the migrations (section 2). *Authentication → Providers → Email*: enabled; make sure the email template includes `{{ .Token }}` (the 6-digit code).
2. **Seed your first member** (once, SQL Editor): `insert into public.wedding_members (email, role) values ('you@example.com','admin');` (confirm column names with `inspect_schema.sql` if your table differs).
3. **Vercel:** import the project (Framework: Vite; build `npm run build`; output `dist` — `vercel.json` already sets this, the SPA rewrite and security headers).
   Add Environment Variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Production and Preview), then deploy.
4. **Supabase → Authentication → URL Configuration:** set **Site URL** to your Vercel URL (e.g. `https://avs-wedding.vercel.app`) and add **Redirect URLs**: that URL, `https://avs-wedding.vercel.app/**` and `http://localhost:5173/**`.
5. Open the live URL, sign in with the OTP, check **Settings → Database check**, then install the PWA.

## 6. Project structure

```
src/
  features/   auth · dashboard · events · vendors · finance · tasks · guests · reports · settings   (pages + service + css)
  components/ common (ui kit, Field, providers) · modals · charts · layout (AppShell: sidebar / bottom nav)
  hooks/      DataProvider (loads all tables, reloads after each mutation) · useAction · useOnline · useReminders · contexts
  lib/        finance.ts (single source of truth) · normalize.ts · stats.ts · schema.ts · api.ts · supabase.ts · utils/ · validations/
  styles/     variables (light/dark tokens) · global · layout · components (responsive + print)
supabase/     migrations/ · run_all_migrations.sql · inspect_schema.sql
public/       PWA manifest, service worker, offline page, icons
```

## 7. Feature completion table

| Phase | Feature | Status | Evidence |
|---|---|---|---|
| 1 | Dashboard (stats, charts, deadlines, activity), event CRUD, status, event detail | ✅ | browser walkthrough (mock backend); charts rendered |
| 2 | Vendors CRUD, categories, deliverables, payments (overpay + duplicate-reference rejection, correct balances), documents in private bucket | ✅ UI/logic · ⏳ file upload on your bucket | walkthrough; upload needs your Storage |
| 3 | Tasks CRUD, priority/status, due dates, checklist, comments | ✅ | walkthrough |
| 4 | Guests CRUD, event-specific invitations & RSVP, validated CSV import / export, stats | ✅ | walkthrough + CSV unit tests |
| 5 | Category budgets, expenses, payments, no double counting, overpaid/outstanding | ✅ | 24 unit tests + walkthrough totals |
| 6 | Reports (10 tables) with CSV + print/PDF; Settings (theme, name, currency, budget, reminders, data export, DB check, access approval); PWA | ✅ build · ⏳ install on your domain | build output; preview served manifest, icons, `sw.js` |
| — | Responsive (sidebar ↔ bottom nav, tables ↔ cards, bottom-sheet modals), light/dark | ✅ | no horizontal overflow on all 8 pages at 390 px and 768 px; dark mode + modal checked |
| — | Email OTP auth, `wedding_members` gate, RLS | ✅ logic · ⏳ on your project | migrations tested on local Postgres; not run on your Supabase |

## 8. Production readiness report

**Verified in this build**
* `tsc -b` strict: clean · `eslint`: clean · `vitest`: 24/24 · `vite build`: succeeds (charts lazy-loaded).
* Migrations applied twice on a clean local Postgres 17 with a stub of Supabase auth/storage: idempotent; constraints, trigger and cascades behave.
* Browser journey on a **mock** PostgREST/GoTrue server: login, event, vendor, deliverable, payment, task + checklist + comment, guest + invitation + CSV import, expenses/budget totals.
* Secrets scan: no `service_role` key or JWT in source; no `.env` shipped, only `.env.example`.
* Service worker never intercepts cross-origin (Supabase) requests; private data is not cached.

**Not verified (needs you)** ⏳
* Migrations and RLS against **your** Supabase project (real column names may differ — use *Settings → Database check*).
* Real email OTP delivery, redirect URLs, Storage uploads, Vercel deployment, PWA install on your domain/devices.
* Browsers other than Chromium; automated end-to-end tests (only unit tests are included); Lighthouse/accessibility audit (basic ARIA labels, focus styles and 44 px touch targets are in place).
* Print/PDF layout was reviewed in code, not on a physical printer.

**Known limitations**
* Reminders fire when the app is opened (no scheduled email/push).
* Data is loaded wholesale per session — fine for one wedding, not designed for thousands of guests.
* Single-wedding model (no `wedding_id`), matching your existing schema.
* Main bundle ≈ 600 kB (≈170 kB gzip).

## 9. Go-live checklist (you)
- [ ] Run `supabase/run_all_migrations.sql`; read the NOTICE lines
- [ ] Insert yourself into `wedding_members` as admin
- [ ] Set Vercel env vars, deploy, set Supabase Site URL + Redirect URLs
- [ ] Sign in with OTP; Settings → Database check shows all green
- [ ] Create an event, vendor + payment, upload a document, export a report
- [ ] Second account: request access → approve → confirm a read-only role cannot edit
- [ ] Install the PWA on a phone; test the offline banner
