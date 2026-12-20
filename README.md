# Rental Connect

Cleaned source package prepared from the uploaded project archive.

## Local setup

1. Install Node.js (use a version supported by Next.js 16).
2. Copy `.env.example` to `.env` and set the required local values.
3. Run `npm install`.
4. Run `npm run dev` and open http://localhost:3000.

## Before production deployment

- This archive intentionally excludes `.env`, `.git`, the local `db` folder/database, and temporary upload/build files.
- The Prisma schema and database adapter support a hosted Turso/libSQL database. Configure the correct hosted `DATABASE_URL` and `DATABASE_AUTH_TOKEN` in Vercel before deploying.
- Image records are stored in the database, so test image upload and retrieval against the hosted database.
- The uploaded archive did not contain `scripts/create-admin.cjs`, although the original package manifest referenced it. That broken script reference has been removed. The admin account bootstrap process is not verified by this cleanup; verify the existing admin/authentication routes before production use.
- No production build or end-to-end authentication, owner/tenant role, property CRUD, contact form, or admin-dashboard test has been completed as part of packaging.

Do not upload secrets or a local database containing real user data to a public repository.
