// Fail-safe Prisma access layer.
//
// The whole database integration is OPTIONAL and must never take the public
// site down. Rules enforced here:
//   * If DATABASE_URL is not set, we never even load the Prisma client.
//   * The client is loaded lazily via createRequire so a missing/ungenerated
//     client can't crash module import at boot.
//   * `withDb(fn, fallback)` runs a DB operation but ALWAYS resolves — on any
//     error it logs and returns the provided fallback, so callers degrade to
//     the file-based sources instead of throwing.

import { createRequire } from "node:module"
import type { PrismaClient } from "@prisma/client"

// ESM-safe require, used to lazily load the generated Prisma client at runtime.
const nodeRequire = createRequire(import.meta.url)

/** True only when a DATABASE_URL is configured. Cheap, makes no connection. */
export const isDbConfigured = (): boolean => Boolean(process.env.DATABASE_URL)

let client: PrismaClient | null | undefined
// After a hard failure we stop retrying for the process lifetime to avoid
// hammering an unreachable database on every request.
let disabled = false

/**
 * Returns a shared PrismaClient, or null when the DB is not configured / the
 * client cannot be constructed. Never throws.
 */
export function getPrisma(): PrismaClient | null {
  if (disabled) return null
  if (client !== undefined) return client
  if (!isDbConfigured()) {
    client = null
    return null
  }
  try {
    const { PrismaClient: Client } = nodeRequire("@prisma/client") as {
      PrismaClient: new (...args: unknown[]) => PrismaClient
    }
    client = new Client({ log: ["error"] })
    return client
  } catch (err) {
    console.error("[db] Failed to initialize Prisma client — using file fallback:", err)
    client = null
    disabled = true
    return null
  }
}

/**
 * Runs `fn` against the database and returns its result. On ANY problem
 * (no DB configured, connection error, query error) it logs and returns
 * `fallback` so the caller can degrade gracefully. Never rejects.
 */
export async function withDb<T>(
  fn: (db: PrismaClient) => Promise<T>,
  fallback: T,
  label = "db-op",
): Promise<T> {
  const db = getPrisma()
  if (!db) return fallback
  try {
    return await fn(db)
  } catch (err) {
    console.error(`[db] ${label} failed — using fallback:`, err instanceof Error ? err.message : err)
    return fallback
  }
}

/**
 * Like withDb but signals success/failure to the caller (used by dual-write so
 * we can log whether the DB copy was saved). Never throws.
 */
export async function tryDb<T>(
  fn: (db: PrismaClient) => Promise<T>,
  label = "db-op",
): Promise<{ ok: true; value: T } | { ok: false }> {
  const db = getPrisma()
  if (!db) return { ok: false }
  try {
    return { ok: true, value: await fn(db) }
  } catch (err) {
    console.error(`[db] ${label} failed:`, err instanceof Error ? err.message : err)
    return { ok: false }
  }
}
