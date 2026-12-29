# Rental Connect — Deployment & Maintenance Guide

How to run the project locally, deploy it to Vercel, and keep the production
database in sync with the schema.

---

## 1. Project Overview

| Layer     | Technology |
| --------- | ---------- |
| Frontend  | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, Framer Motion, Zustand |
| Backend   | Next.js API Route Handlers (Node.js runtime) — every API lives in `src/app/api/**/route.ts` |
| Database  | Prisma + libSQL driver adapter: a SQLite file locally (`file:./db/custom.db`), a hosted Turso database in production (`libsql://...`) |
| Auth      | bcryptjs password hashing + httpOnly JWT session cookies (jose). Separate tenant, owner and admin portals |
| Uploads   | Property images (JPG/PNG/WEBP, max 4 MB) are validated by magic bytes and stored in the `UploadedImage` table, served from `/api/images/[id]` |

---

## 2. Run Locally

```bash
npm install
cp .env.example .env      # DATABASE_URL=file:./db/custom.db, ADMIN_JWT_SECRET=...
npm run db:setup          # creates the tables from prisma/schema.sql
ADMIN_EMAIL="admin@rentalconnect.com" ADMIN_PASSWORD="YourStrongPass1" ADMIN_NAME="Site Admin" \
  npm run create-admin    # creates (or resets) the administrator account
npm run dev               # http://localhost:3000
```

Useful commands:

```bash
npm run build             # production build (type errors fail the build)
npm start                 # serve the production build locally
npm run lint              # ESLint
```

> There is no pre-seeded default password in the repository. The only way an
> admin account is created is `npm run create-admin` (or an existing admin
> promoting a user from the Admin Panel). Passwords are validated (min 8 chars,
> letter + number) and stored as bcrypt hashes (cost 12).

### Changing the admin password

Re-run the bootstrap script with the same `ADMIN_EMAIL` and a new
`ADMIN_PASSWORD`. If the email belongs to a tenant/owner account the script
refuses to modify it.

---

## 3. Environment Variables

| Variable | Required | Purpose |
| -------- | -------- | ------- |
| `DATABASE_URL` | Yes | `file:./db/custom.db` locally, `libsql://<db>-<org>.turso.io` in production |
| `DATABASE_AUTH_TOKEN` | Hosted DB only | Token from `turso db tokens create <db>` (not needed for a local file) |
| `ADMIN_JWT_SECRET` | Production (min 32 chars) | Signs session JWTs. Generate with `openssl rand -base64 48`. In production the app refuses to issue or verify sessions without it |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Only for `npm run create-admin` | One-time administrator bootstrap; not read by the running app |

`.env`, `.env.*` (except `.env.example`), `db/`, `*.db`, `node_modules` and
`.next` are git-ignored. Never commit secrets or a local database file.

---

## 4. Production Database (Turso / libSQL)

Vercel's filesystem is ephemeral, so production uses a hosted Turso database —
the same SQLite schema and Prisma models, no code changes.

```bash
# One-time: create the database (https://docs.turso.tech/cli)
turso auth signup
turso db create rental-connect
turso db show rental-connect --url       # -> DATABASE_URL  (libsql://...)
turso db tokens create rental-connect    # -> DATABASE_AUTH_TOKEN
```

Then create the tables and the admin account. Both scripts read the same env
vars and work against any `DATABASE_URL`:

```bash
DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." npm run db:setup
DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." \
  ADMIN_EMAIL="you@yourdomain.com" ADMIN_PASSWORD="YourStrongPass1" ADMIN_NAME="Site Admin" \
  npm run create-admin
```

`db:setup` applies the exact SQL Prisma generates for `prisma/schema.prisma`
(checked in as `prisma/schema.sql`). It is idempotent: if the `User` table
already exists it does nothing. If you change the Prisma schema, regenerate it
with:

```bash
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > prisma/schema.sql
```

---

## 5. Deploy to Vercel

1. Import the GitHub repository in Vercel (Framework preset: **Next.js**).
   `vercel.json` already pins `framework: nextjs`, `npm install` and
   `npm run build`; no other build settings are needed.
   `postinstall` runs `prisma generate` automatically.
2. Add these Environment Variables for **all** environments:
   - `DATABASE_URL`
   - `DATABASE_AUTH_TOKEN`
   - `ADMIN_JWT_SECRET`
3. Deploy. First build takes ~2–3 minutes.
4. Verify on the deployment URL:
   - Homepage renders; property listing, search and filters work.
   - Tenant / owner registration and login work; each role is rejected from
     the other portals.
   - Admin login opens the Admin Panel with live statistics.
   - An owner can post a property and upload images; the image loads from
     `/api/images/[id]`.
   - The contact form message appears under Admin → Contact Queries.

Notes:

- `vercel.json` contains no `localhost` references; all API calls are
  same-origin relative paths.
- Client-side routes (`/admin`, `/properties`, `/contact`, …) are rewritten to
  `/` in `next.config.ts`, so refreshing deep links never 404s.
- Security headers (`X-Content-Type-Options`, `Referrer-Policy`, HSTS,
  `Permissions-Policy`) are set in `next.config.ts`.
- Image uploads are stored in the database, so they persist on Vercel without
  any extra storage service. Each file is limited to 4 MB, under Vercel's
  request body limit.
- The package manager is **npm** (`package-lock.json`). Do not add a pnpm
  lockfile — Vercel picks the package manager from the lockfile.

---

## 6. Security model (what the API enforces)

- Passwords: bcrypt (cost 12); legacy plaintext hashes are upgraded on login.
- Sessions: httpOnly, signed JWT cookies (`rc-session`, plus `rc-admin-session`
  for admins), with a Bearer-token fallback for embedded preview contexts.
- Role checks are done server-side against the database role:
  - Registration only accepts `tenant` or `owner` (never `admin`).
  - Login requires the portal (`tenant` / `owner` / `admin`) to match the
    account's stored role; deactivated accounts cannot log in.
  - Only owners create/manage their own listings and upload images.
  - `/api/admin/*` requires an admin session.
- Property create/update/delete derive the owner from the signed session
  (never from client-supplied `ownerId`).
- Uploaded images are validated by magic bytes and only deletable by their
  uploader/admin and only when no property references them.
- Login attempts are rate-limited (5 failures / 10 minutes per email+IP).
