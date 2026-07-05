// CMS Phase 5: Menu Builder store. CRUD over NavigationItem plus a public
// grouped read used to merge CMS links into the storefront nav. Degrades to
// empty lists when the DB is unavailable so the storefront's built-in system
// links always render.

import { withDb, tryDb } from "../lib/db.js"

export const NAV_PLACEMENTS = ["HEADER", "FOOTER", "MOBILE", "QUICK_LINKS"] as const
export type NavPlacement = (typeof NAV_PLACEMENTS)[number]

export function isNavPlacement(v: unknown): v is NavPlacement {
  return typeof v === "string" && (NAV_PLACEMENTS as readonly string[]).includes(v)
}

export interface NavigationItem {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  placement: NavPlacement
  parentId: string | null
  sortOrder: number
  isActive: boolean
  openInNewTab: boolean
  createdAt: string
  updatedAt: string
}

interface NavRow {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  placement: string
  parentId: string | null
  sortOrder: number
  isActive: boolean
  openInNewTab: boolean
  createdAt: Date
  updatedAt: Date
}

function rowToItem(row: NavRow): NavigationItem {
  return {
    id: row.id,
    labelUa: row.labelUa,
    labelRu: row.labelRu,
    labelEn: row.labelEn,
    url: row.url,
    placement: (isNavPlacement(row.placement) ? row.placement : "HEADER") as NavPlacement,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    openInNewTab: row.openInNewTab,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

// Reserved URL prefixes that CMS menu links must never override/point at in a
// way that would shadow core routes. Validated at the route layer.
export const RESERVED_URL_PREFIXES = [
  "/catalog",
  "/product",
  "/admin",
  "/cart",
  "/checkout",
  "/account",
  "/login",
  "/register",
  "/api",
]

/**
 * Validates a menu URL. Must be an internal path starting with "/" or an
 * absolute http(s) URL. Returns a cleaned string or null when invalid.
 */
export function sanitizeNavUrl(raw: unknown): string | null {
  const url = String(raw ?? "").trim()
  if (!url) return null
  if (url.length > 500) return null
  if (url.startsWith("/")) {
    // No protocol-relative (//host) or backslash tricks.
    if (url.startsWith("//") || url.includes("\\")) return null
    return url
  }
  if (/^https?:\/\//i.test(url)) return url
  return null
}

export interface ListNavOptions {
  placement?: NavPlacement
  activeOnly?: boolean
}

/** Lists navigation items, ordered by placement + sortOrder. */
export async function listNavigation(opts: ListNavOptions = {}): Promise<NavigationItem[]> {
  const rows = await withDb<NavRow[] | null>(
    async (db) =>
      (await db.navigationItem.findMany({
        where: {
          ...(opts.placement ? { placement: opts.placement } : {}),
          ...(opts.activeOnly ? { isActive: true } : {}),
        },
        orderBy: [{ placement: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        take: 500,
      })) as unknown as NavRow[],
    null,
    "nav.list",
  )
  return (rows ?? []).map(rowToItem)
}

/** Public grouped nav for the storefront (active items only), by placement. */
export async function getPublicNavigation(): Promise<Record<NavPlacement, NavigationItem[]>> {
  const items = await listNavigation({ activeOnly: true })
  const grouped: Record<NavPlacement, NavigationItem[]> = {
    HEADER: [],
    FOOTER: [],
    MOBILE: [],
    QUICK_LINKS: [],
  }
  for (const item of items) grouped[item.placement].push(item)
  return grouped
}

export interface NavInput {
  labelUa?: string
  labelRu?: string
  labelEn?: string
  url: string
  placement: NavPlacement
  parentId?: string | null
  sortOrder?: number
  isActive?: boolean
  openInNewTab?: boolean
}

export async function createNavigationItem(input: NavInput): Promise<NavigationItem | null> {
  const result = await tryDb(
    (db) =>
      db.navigationItem.create({
        data: {
          labelUa: (input.labelUa ?? "").slice(0, 200),
          labelRu: (input.labelRu ?? "").slice(0, 200),
          labelEn: (input.labelEn ?? "").slice(0, 200),
          url: input.url,
          placement: input.placement,
          parentId: input.parentId ?? null,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
          openInNewTab: input.openInNewTab ?? false,
        },
      }),
    "nav.create",
  )
  return result.ok ? rowToItem(result.value as unknown as NavRow) : null
}

export async function updateNavigationItem(
  id: string,
  patch: Partial<NavInput>,
): Promise<NavigationItem | null> {
  const result = await tryDb(
    (db) =>
      db.navigationItem.update({
        where: { id },
        data: {
          ...(patch.labelUa !== undefined ? { labelUa: patch.labelUa.slice(0, 200) } : {}),
          ...(patch.labelRu !== undefined ? { labelRu: patch.labelRu.slice(0, 200) } : {}),
          ...(patch.labelEn !== undefined ? { labelEn: patch.labelEn.slice(0, 200) } : {}),
          ...(patch.url !== undefined ? { url: patch.url } : {}),
          ...(patch.placement !== undefined ? { placement: patch.placement } : {}),
          ...(patch.parentId !== undefined ? { parentId: patch.parentId } : {}),
          ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
          ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
          ...(patch.openInNewTab !== undefined ? { openInNewTab: patch.openInNewTab } : {}),
        },
      }),
    "nav.update",
  )
  return result.ok ? rowToItem(result.value as unknown as NavRow) : null
}

export async function deleteNavigationItem(id: string): Promise<boolean> {
  // Detach children first so removing a parent never orphans dropdown items.
  await tryDb(
    (db) => db.navigationItem.updateMany({ where: { parentId: id }, data: { parentId: null } }),
    "nav.detachChildren",
  )
  const result = await tryDb((db) => db.navigationItem.delete({ where: { id } }), "nav.delete")
  return result.ok
}
