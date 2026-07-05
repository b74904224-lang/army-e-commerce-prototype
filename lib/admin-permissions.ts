// CMS Phase 5: client-side mirror of the backend permission map
// (server/src/lib/permissions.ts). Used ONLY to hide/show admin UI — the
// backend independently enforces every permission, so this can never grant
// access, only tidy the interface.

import type { AdminPermission, AdminProfile } from "./admin-api"

export const ROLE_PERMISSIONS: Record<string, AdminPermission[]> = {
  ADMIN: [
    "products",
    "categories",
    "pages",
    "homepage",
    "media",
    "navigation",
    "settings",
    "orders",
    "users",
    "audit",
    "backups",
  ],
  MANAGER: ["products", "categories", "pages", "homepage", "media", "navigation", "settings", "orders"],
  CONTENT_EDITOR: ["pages", "homepage", "media", "navigation"],
  ORDERS_MANAGER: ["orders"],
}

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Адміністратор",
  MANAGER: "Менеджер",
  CONTENT_EDITOR: "Контент-редактор",
  ORDERS_MANAGER: "Менеджер замовлень",
  USER: "Користувач",
}

/**
 * Resolves the effective permission list for a profile. Prefers the
 * server-provided `permissions` array; falls back to the static role map (so
 * older backends still gate correctly).
 */
export function resolvePermissions(profile: AdminProfile | null | undefined): AdminPermission[] {
  if (!profile) return []
  if (profile.permissions && profile.permissions.length > 0) return profile.permissions
  return ROLE_PERMISSIONS[profile.role] ?? []
}

export function hasPermission(
  profile: AdminProfile | null | undefined,
  permission: AdminPermission,
): boolean {
  return resolvePermissions(profile).includes(permission)
}
