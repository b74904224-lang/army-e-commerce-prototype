// Admin authentication — deliberately ISOLATED from the existing (file-based)
// customer auth so this PR cannot weaken or change how normal users log in.
//
// * Admins live ONLY in the PostgreSQL `users` table with role = ADMIN.
// * Admin tokens embed `role: "ADMIN"` and a distinct `scope: "admin"` so a
//   regular customer JWT (which has neither) can never pass the admin guard.
// * When there is no database configured / reachable, or no admin user exists,
//   admin login is simply unavailable (503) and every admin endpoint is denied.

import jwt from "jsonwebtoken"
import type { SignOptions } from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { env } from "../config/env.js"
import { withDb, isDbConfigured } from "./db.js"
import { isAdminCapableRole, type AdminRole } from "./permissions.js"

export interface AdminJwtPayload {
  sub: string // admin user id
  email: string
  name: string | null
  // CMS Phase 5: token now carries the actual admin-capable role (ADMIN,
  // MANAGER, CONTENT_EDITOR, ORDERS_MANAGER). Older tokens only ever had
  // "ADMIN", which is still valid.
  role: AdminRole
  scope: "admin"
}

interface AdminUserRow {
  id: string
  email: string
  name: string | null
  passwordHash: string
  role: "USER" | "ADMIN" | "MANAGER" | "CONTENT_EDITOR" | "ORDERS_MANAGER"
}

/** True only when a database is configured (does not open a connection). */
export const isAdminAuthConfigured = (): boolean => isDbConfigured()

export function signAdminToken(payload: Omit<AdminJwtPayload, "scope">): string {
  return jwt.sign({ ...payload, scope: "admin" }, env.jwtSecret, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as SignOptions)
}

export function verifyAdminToken(token: string): AdminJwtPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Partial<AdminJwtPayload>
    // Must be an admin-scoped token for an admin-capable role. A regular
    // customer JWT (no scope/role) can never pass.
    if (decoded?.scope !== "admin" || !decoded.sub || !isAdminCapableRole(decoded.role)) return null
    return decoded as AdminJwtPayload
  } catch {
    return null
  }
}

/**
 * Validates admin credentials against the DB. Returns the admin payload on
 * success, or null on any failure (no DB, unknown user, wrong password, or a
 * non-admin account). Runs a bcrypt comparison even when the user is missing to
 * reduce user-enumeration timing differences. Never throws.
 */
export async function verifyAdminCredentials(
  email: string,
  password: string,
): Promise<Omit<AdminJwtPayload, "scope"> | null> {
  const normalized = email.trim().toLowerCase()
  const user = await withDb<AdminUserRow | null>(
    async (db) =>
      (await db.user.findUnique({ where: { email: normalized } })) as unknown as AdminUserRow | null,
    null,
    "admin.findUser",
  )

  // Constant-ish work regardless of whether the user exists / is an admin.
  const hash = user?.passwordHash ?? "$2a$12$0000000000000000000000000000000000000000000000000000"
  const passwordOk = await bcrypt.compare(password, hash).catch(() => false)

  // Any admin-capable role (ADMIN / MANAGER / CONTENT_EDITOR / ORDERS_MANAGER)
  // may sign in; plain USER accounts cannot.
  if (!user || !isAdminCapableRole(user.role) || !passwordOk) return null

  return { sub: user.id, email: user.email, name: user.name, role: user.role }
}
