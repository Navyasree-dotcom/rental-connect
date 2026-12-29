/**
 * Creates or resets the administrator account.
 *
 * Uses only environment variables (never command-line arguments, so the
 * password does not end up in shell history or process listings):
 *
 *   ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="..." ADMIN_NAME="Site Admin" \
 *     npm run create-admin
 *
 * Works against the same database the app uses (local SQLite file or a
 * hosted Turso/libSQL database via DATABASE_URL + DATABASE_AUTH_TOKEN).
 */
import { existsSync, readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';
import { hash } from 'bcryptjs';

// Load local env files without overriding values already present in the
// environment (Vercel/production injects variables directly).
for (const file of ['.env.local', '.env.development.local', '.env']) {
  if (!existsSync(file)) continue;
  for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const name = (process.env.ADMIN_NAME || 'Administrator').trim() || 'Administrator';

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Set ADMIN_EMAIL to a valid email address.');
  process.exit(1);
}
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  console.error('Set ADMIN_PASSWORD to at least 8 characters containing a letter and a number.');
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Use file:./db/custom.db locally or your libsql:// Turso URL in production.');
  process.exit(1);
}

const adapter = new PrismaLibSQL({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
});
const db = new PrismaClient({ adapter });

try {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing && existing.role !== 'admin') {
    console.error(`Refusing to modify ${email}: it already belongs to a ${existing.role} account.`);
    process.exit(1);
  }

  const passwordHash = await hash(password, 12);
  if (existing) {
    await db.user.update({
      where: { email },
      data: { password: passwordHash, name, role: 'admin', status: 'active' },
    });
    console.log(`Administrator password reset for ${email}.`);
  } else {
    await db.user.create({
      data: { email, password: passwordHash, name, role: 'admin', status: 'active' },
    });
    console.log(`Administrator account created for ${email}.`);
  }
} catch (error) {
  console.error('Failed to bootstrap administrator:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
