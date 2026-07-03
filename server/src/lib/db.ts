// Lazy, fail-safe Prisma access for the transition/fallback architecture.
//
// GOLDEN RULE: the public storefront must never crash because of the database.
// If DATABASE_URL is missing, the client can't be created, or a query throws at
// runtime, every helper here degrades gracefully so callers fall back to the
// bundled file data (src/data/products.ts) and the orders.jsonl backup.
//
// `prisma generate` + `tsc` never need a live database, so builds and Vercel
// previews work without DATABASE_URL.

import { createRequire } from "node:module"
import type { PrismaClient } from "@prisma/client"

// ESM-safe require, used to lazily load the generated Prisma client at runtime.
const nodeRequire = createRequire(import.meta.url)

/** True only when a DATABASE_URL is configured. Cheap, no connection made. */
export function isDbConfigured(): boolean {
  return typeof process.env.DATABASE_URL === "string" && process.env.DATABASE_URL.length > 0
}

let prisma: PrismaClient | null = null
let creationFailed = false

/**
 * Returns a singleton PrismaClient, or null when the database is not configured
 * or the client cannot be constructed. Never throws.
 */
export function getPrisma(): PrismaClient | null {
  if (!isDbConfigured() || creationFailed) return null
  if (prisma) return prisma
  try {
    // Require lazily so environments without a generated client never crash on
    // import. The server build runs `prisma generate` first, so types resolve.
    const { PrismaClient: Client } = nodeRequire("@prisma/client") as {
      PrismaClient: new (...args: unknown[]) => PrismaClient
    }
    prisma = new Client({ log: ["warn", "error"] })
    return prisma
  } catch (err) {
    creationFailed = true
    console.error("[db] Prisma client unavailable, falling back to file storage:", err)
    return null
  }
}

/**
 * Runs `fn` with a live Prisma client and returns its result. If the database
 * is not configured/available or the operation throws, returns `fallback`
 * instead (after logging). Callers use this to transparently fall back to files.
 */
export async function withDb<T>(
  fn: (db: PrismaClient) => Promise<T>,
  fallback: T,
  context = "operation",
): Promise<T> {
  const db = getPrisma()
  if (!db) return fallback
  try {
    return await fn(db)
  } catch (err) {
    console.error(`[db] ${context} failed, using fallback:`, err)
    return fallback
  }
}

/**
 * Lightweight health probe. Returns true only if a trivial query succeeds.
 * Never throws.
 */
export async function isDbHealthy(): Promise<boolean> {
  const db = getPrisma()
  if (!db) return false
  try {
    await db.$queryRaw`SELECT 1`
    return true
  } catch (err) {
    console.error("[db] Health check failed:", err)
    return false
  }
}
