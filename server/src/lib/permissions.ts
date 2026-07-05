// CMS Phase 5: role → permission mapping. SINGLE SOURCE OF TRUTH for what each
// admin-panel role may do. Mirrored (labels only) on the frontend in
// lib/admin-permissions.ts — keep the permission keys in sync.
//
// SAFETY: ADMIN always has every permission. Non-admin roles are strictly
// additive scoped access; they can never touch role management or backups.

export type AdminRole = "ADMIN" | "MANAGER" | "CONTENT_EDITOR" | "ORDERS_MANAGER"

/** Roles that are allowed to authenticate into the admin panel at all. */
export const ADMIN_CAPABLE_ROLES: readonly AdminRole[] = [
  "ADMIN",
  "MANAGER",
  "CONTENT_EDITOR",
  "ORDERS_MANAGER",
]

export function isAdminCapableRole(role: unknown): role is AdminRole {
  return typeof role === "string" && (ADMIN_CAPABLE_ROLES as readonly string[]).includes(role)
}

// Permission keys map to admin capability areas.
export type Permission =
  | "products"
  | "categories"
  | "pages"
  | "homepage"
  | "media"
  | "settings"
  | "orders"
  | "users" // role management
  | "navigation"
  | "audit"
  | "backups"

// Per-role permission sets. ADMIN is handled specially (all permissions).
const ROLE_PERMISSIONS: Record<Exclude<AdminRole, "ADMIN">, readonly Permission[]> = {
  MANAGER: ["products", "categories", "pages", "homepage", "settings", "orders", "media", "navigation"],
  CONTENT_EDITOR: ["pages", "homepage", "media"],
  ORDERS_MANAGER: ["orders"],
}

/** True when the given role may perform actions in the given permission area. */
export function roleHasPermission(role: AdminRole, permission: Permission): boolean {
  if (role === "ADMIN") return true
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

/** Full permission list for a role (used by the frontend gate / nav). */
export function permissionsForRole(role: AdminRole): Permission[] {
  if (role === "ADMIN") {
    return [
      "products", "categories", "pages", "homepage", "media",
      "settings", "orders", "users", "navigation", "audit", "backups",
    ]
  }
  return [...(ROLE_PERMISSIONS[role] ?? [])]
}
