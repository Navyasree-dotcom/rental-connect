/**
 * Applies prisma/schema.sql to the database pointed to by DATABASE_URL.
 *
 * The Prisma CLI's migrate/db push commands cannot talk to hosted
 * Turso/libSQL URLs, so this script runs the exact SQL Prisma generates for
 * the schema directly through @libsql/client. It works for both a local
 * sqlite file (`file:./db/custom.db`) and a hosted database (`libsql://...`).
 *
 *   npm run db:setup
 *
 * Safe to re-run: if the schema is already present it does nothing.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { createClient } from '@libsql/client';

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

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Use file:./db/custom.db locally or your libsql:// Turso URL in production.');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const schemaSql = readFileSync(join(root, 'prisma', 'schema.sql'), 'utf8');

// A local sqlite file needs its parent directory to exist before opening.
if (url.startsWith('file:')) {
  mkdirSync(dirname(resolve(process.cwd(), url.slice('file:'.length))), { recursive: true });
}

const client = createClient({
  url,
  authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
});

try {
  const existing = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'User'"
  );
  if (existing.rows.length > 0) {
    console.log('Database schema already exists — nothing to do.');
  } else {
    await client.executeMultiple(schemaSql);
    console.log('Database schema created.');
  }
} catch (error) {
  console.error('Failed to initialize database:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  client.close();
}
