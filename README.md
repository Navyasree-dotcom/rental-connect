# Rental Connect

India's no-broker rental platform: tenants browse and contact property owners
directly, owners manage their listings, and administrators manage users,
properties, messages and site activity.

| Layer    | Technology |
| -------- | ---------- |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, Framer Motion, Zustand |
| Backend  | Next.js API Route Handlers (Node.js runtime) |
| Database | SQLite technology through the Prisma libSQL driver adapter — a local file in development, a hosted Turso database in production |
| Auth     | bcrypt password hashing + httpOnly signed JWT session cookies (tenant / owner / admin roles) |
| Uploads  | Property images are validated server-side and stored in the database, served from `/api/images/[id]` |

## Local setup

```bash
npm install
cp .env.example .env                # DATABASE_URL=file:./db/custom.db, ADMIN_JWT_SECRET=...
npm run db:setup                    # creates the tables from prisma/schema.sql
ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="YourStrongPass1" ADMIN_NAME="Site Admin" \
  npm run create-admin              # creates (or resets) the administrator account
npm run dev                         # http://localhost:3000
```

## Scripts

| Script | Purpose |
| ------ | ------- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build (TypeScript errors fail the build) |
| `npm start` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run db:setup` | Apply `prisma/schema.sql` to the database in `DATABASE_URL` (local file or hosted Turso) |
| `npm run create-admin` | Create/reset the admin account from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` |
| `npm run db:push` | Prisma schema push (local SQLite file only) |

## Deploying to Vercel

See [DEPLOYMENT.md](./DEPLOYMENT.md). In short, the project needs three
environment variables in Vercel:

- `DATABASE_URL` — your hosted Turso/libSQL database URL (`libsql://...`)
- `DATABASE_AUTH_TOKEN` — the Turso database token
- `ADMIN_JWT_SECRET` — a random secret of at least 32 characters

Then run `npm run db:setup` and `npm run create-admin` once against that
database (both read the same `DATABASE_URL` / `DATABASE_AUTH_TOKEN`).

The app declares `framework: nextjs` with `npm install` / `npm run build` in
`vercel.json`; deep links to client-side routes (`/admin`, `/properties`, …)
are rewritten to `/` in `next.config.ts` so refreshing them never 404s.
