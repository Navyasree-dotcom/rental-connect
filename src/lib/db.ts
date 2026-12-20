import { PrismaClient } from '@prisma/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'

/**
 * Single Prisma client instance for the whole app.
 *
 * Uses the libSQL driver adapter, so the SAME code runs against:
 *  - a local SQLite file  ->  DATABASE_URL="file:./db/custom.db"
 *  - Turso hosted SQLite  ->  DATABASE_URL="libsql://your-db.turso.io"
 *                             DATABASE_AUTH_TOKEN="..."
 *
 * This keeps SQLite as the database technology while making the app
 * fully deployable to Vercel (where the filesystem is ephemeral and a
 * plain SQLite file cannot persist data).
 */

function createPrisma(): PrismaClient {
  const adapter = new PrismaLibSQL({
    url: process.env.DATABASE_URL || 'file:./db/custom.db',
    // Turso auth token (not required for local file: URLs)
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  })

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db = globalForPrisma.prisma ?? createPrisma()

// Avoid creating duplicate connections during development hot-reload
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
