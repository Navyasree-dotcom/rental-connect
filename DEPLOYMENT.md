# Rental Connect — Deployment & Maintenance Guide

Complete guide for running the project locally in VS Code, uploading to GitHub,
and deploying to Vercel.

---

## 1. Project Overview

| Layer     | Technology                                        |
| --------- | ------------------------------------------------- |
| Frontend  | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, Framer Motion, Zustand |
| Backend   | Next.js API Route Handlers (Node.js runtime)      |
| Database  | SQLite technology via libSQL driver adapter — local file in development, Turso (hosted SQLite) in production |
| Auth      | bcryptjs password hashing + httpOnly JWT session cookies (jose) |
| Uploads   | Stored in the database, served via `/api/images/[id]` |

> The backend is **not** a separate Express server — every API lives in
> `src/app/api/**/route.ts`, which is the architecture Vercel natively runs.
> The old Vite + Express copy of the app has been moved to `legacy/`
> (excluded from git and deployment).

---

## 2. Run Locally in VS Code

```bash
# 1. Install dependencies (Node.js 18+ or 20+ recommended)
npm install            # or: bun install

# 2. Create your environment file
cp .env.example .env   # then edit values if needed

# 3. Create/update the database schema
npm run db:push

# 4. Start the development server
npm run dev            # http://localhost:3000
```

Other useful commands:

```bash
npm run build          # production build (type errors fail the build)
npm start              # serve the production build locally
npm run lint           # ESLint
```

Default admin login: `admin@rentalconnect.com` / `admin123`
(seeded in your database — **change this default password**, see below).

**Securely set / reset the admin password** with the bootstrap script (password
is validated, bcrypt-hashed with cost 12, and never printed or stored in
plaintext — it comes only from environment variables):

```bash
ADMIN_EMAIL="you@yourdomain.com" ADMIN_PASSWORD="YourStrongPass1" ADMIN_NAME="Site Admin" npm run create-admin
```

- If the email is new, an `admin` account is created.
- If the email belongs to an existing admin, its password is reset.
- If the email belongs to a tenant/owner account, the script REFUSES (safety).
- The keys may also be placed in `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`,
  `ADMIN_NAME`) instead of the command line; remove them after use.

> After upgrading, every existing user must **log in again** (sessions are now
> server-side httpOnly cookies instead of client-only state).

---

## 3. Environment Variables

| Variable              | Required  | Purpose                                                        |
| --------------------- | --------- | -------------------------------------------------------------- |
| `DATABASE_URL`        | Yes       | `file:./db/custom.db` locally, `libsql://...` for Turso         |
| `DATABASE_AUTH_TOKEN` | Turso only | Auth token from `turso db tokens create` (empty locally)       |
| `ADMIN_JWT_SECRET`    | Production | Min 32-char random string used to sign session JWTs. Generate: `openssl rand -base64 48`. The app **refuses to log anyone in** in production without it. |

Never commit `.env`. `.gitignore` already excludes it, the database file
(`db/`, `*.db`), logs, and the sandbox-only directories.

---

## 4. Upload to GitHub

```bash
cd rental-connect          # your project folder

# If not already a git repository:
git init
git branch -M main

# Review what will be committed — .env, db/, node_modules, legacy/, scripts/
# are all ignored automatically:
git add .
git status

git commit -m "Rental Connect: full-stack app with admin dashboard"
```

Then create an empty repository on GitHub (github.com → New repository →
**do not** add a README/license) and push:

```bash
git remote add origin https://github.com/<your-username>/rental-connect.git
git push -u origin main
```

Later updates:

```bash
git add .
git commit -m "Describe your change"
git push
```

---

## 5. Deploy to Vercel (step by step)

### Step 1 — Create the production database (Turso, free tier)

```bash
# Install the Turso CLI (once): https://docs.turso.tech/cli/introduction
curl -sSfL https://get.turso-cli.com | sh

turso auth signup          # create a free account
turso db create rental-connect
turso db show rental-connect --url      # → DATABASE_URL  (libsql://…)
turso db tokens create rental-connect   # → DATABASE_AUTH_TOKEN
```

Create the tables in it (schema is identical to the local SQLite file):

```bash
# Generate the SQL schema from the Prisma schema file:
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > schema.sql

# Apply it to Turso (choose one):
turso db shell rental-connect < schema.sql
# …or paste schema.sql into the Turso web console (Database → Console)
```

Seed the admin account (once) — from the Turso web console, run:

```sql
INSERT INTO "User" (id, name, email, password, role, createdAt, updatedAt)
VALUES (
  'admin-main-0001',
  'Admin User',
  'admin@rentalconnect.com',
  '$2a$12$REPLACE_WITH_REAL_BCRYPT_HASH',
  'admin',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);
```

Easiest way to get a real bcrypt hash for `admin123`: log in once locally on a
copy of the DB, or run:

```bash
node -e "console.log(require('bcryptjs').hashSync('admin123', 12))"
```

### Step 2 — Import the repo into Vercel

1. Go to vercel.com → **Add New → Project** → select your GitHub repo.
2. Framework preset is detected automatically (**Next.js**) — leave build
   settings untouched (`npm run build`).
3. Open **Environment Variables** and add for *all environments*:

   | Name                  | Value                                  |
   | --------------------- | -------------------------------------- |
   | `DATABASE_URL`        | `libsql://rental-connect-….turso.io`   |
   | `DATABASE_AUTH_TOKEN` | the token from Step 1                  |
   | `ADMIN_JWT_SECRET`    | long random string (min 32 chars)      |

4. Click **Deploy**. First build takes ~2-3 minutes.

### Step 3 — Verify after deployment

- Open the deployment URL → homepage renders.
- Log in as admin → Admin Panel loads with live statistics.
- Submit the Contact form → the message appears under **Contact Queries**
  (Unread) in the dashboard.
- Open a property page → view counts increase under **Property Views**.

### Notes

- `vercel.json` ships SPA rewrites so deep links like `/admin`, `/properties`,
  `/contact` never 404 on refresh — they all serve the single-page app.
- Image uploads are stored **in the database**, so they persist on Vercel with
  no external storage service. Files up to 4 MB, JPG/PNG/WebP/GIF/AVIF.
- If you later prefer Vercel Postgres/Neon instead of Turso, change the
  Prisma datasource provider to `postgresql`, run `npm run db:push` against the
  new URL, and remove the driver adapter from `src/lib/db.ts`.

---

## 6. What Was Fixed in This Update (summary)

**Bugs fixed**

1. Property edit/delete APIs had **no authentication** — anyone could modify or
   delete any listing. Now requires admin session or the property's owner.
2. Deleting a property with recorded views failed (foreign-key restriction) —
   views are now cleaned up in the same transaction path.
3. Registration accepted a client-supplied `role` — schema now whitelists
   `tenant`/`owner` only (no self-promotion to admin).
4. `POST /api/properties` trusted the client's `ownerId` — now derived from the
   signed session cookie.
5. Image upload called `/api/upload` which **did not exist** — endpoint
   implemented with database-backed storage + `/api/images/[id]` serving route.
6. Empty `src/app/api/route.ts` broke the production build — removed.
7. Syntax error (`const essages, total]`) in the legacy contact-messages route
   broke the production build — duplicate route set removed.
8. Contact submissions were double-written to two models (ContactQuery +
   legacy ContactMessage) — consolidated into ContactQuery with a migration of
   the old rows.
9. Property detail response leaked the owner's bcrypt hash — now stripped.
10. Registration/contact validation used `zodError.errors` (zod v3 API) which
    crashes on zod v4 — switched to `.issues`.
11. `cn()` utility rejected object arguments (incompatible with shadcn
    components) — replaced with the standard clsx + tailwind-merge pattern.
12. Production sessions threw when `ADMIN_JWT_SECRET` was missing — the
    requirement is now enforced and documented (`.env.example`).
13. TypeScript build errors fixed across API routes; `ignoreBuildErrors` is now
    **false** (strict type-checked builds).

**New admin dashboard features**

- Overview: owners / rental-seekers / rented / unread-message cards,
  recent user registrations, most-viewed properties — all from the live DB.
- Contact queries: Read/Unread badges, unread filter, auto mark-read on open,
  server-side unread counter.
- Users: role filter, details dialog with activity counts and recent
  properties, authorized role changes (self-demotion blocked).
- Session security: every user gets an httpOnly JWT cookie; owner actions
  (post/edit/delete/upload) are verified server-side.

**Vercel readiness**

- `vercel.json` with SPA rewrites, `.env.example`, updated `.gitignore`,
  npm-compatible `package.json` scripts (`build`, `start`, `postinstall`),
  regenerated `package-lock.json`, and the libSQL/Turso database adapter.
- Verified: `npm run build` passes, production server serves all pages/APIs,
  DB reads and writes work in production mode.
