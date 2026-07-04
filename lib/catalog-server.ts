// Server-only helpers for resolving storefront categories at request time.
//
// Used by Server Components (dynamic category route + metadata) so that
// categories added/renamed in the admin resolve correctly, while always
// falling back to the bundled file catalog when the backend is unavailable.
// No "use client" — this must stay server-safe.

import { API_BASE_URL, isApiConfigured } from "./api-client"
import { CATEGORIES_ENDPOINT } from "./api"
import { categories as fallbackCategories, getCategoryById, type Category } from "./catalog"

/**
 * Fetches the public category list from the backend at request time, falling
 * back to the bundled catalog on any error / when the API is not configured.
 * Kept uncached (no-store) so admin edits appear without a redeploy.
 */
export async function fetchServerCategories(): Promise<Category[]> {
  if (!isApiConfigured) return fallbackCategories
  try {
    const res = await fetch(`${API_BASE_URL}${CATEGORIES_ENDPOINT}`, { cache: "no-store" })
    if (!res.ok) return fallbackCategories
    const data = (await res.json()) as Category[]
    return Array.isArray(data) && data.length > 0 ? data : fallbackCategories
  } catch {
    return fallbackCategories
  }
}

/** Resolves a single category by slug (id), preferring live data. */
export async function resolveServerCategory(id: string): Promise<Category | undefined> {
  const list = await fetchServerCategories()
  return list.find((c) => c.id === id) ?? getCategoryById(id)
}
