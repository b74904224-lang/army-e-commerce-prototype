// Server-only helper for resolving a public CMS page at request time.
//
// Used by the dynamic root-level [slug] Server Component + its metadata. Always
// degrades safely: when the API is not configured, the backend is unreachable,
// or the page is missing/inactive, it returns null so the route can render a
// 404 without ever crashing the storefront. No "use client".

import { API_BASE_URL, isApiConfigured } from "./api-client"
import { isReservedSlug } from "./reserved-routes"

export interface PublicPage {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  metaTitleUa: string | null
  metaTitleRu: string | null
  metaTitleEn: string | null
  metaDescriptionUa: string | null
  metaDescriptionRu: string | null
  metaDescriptionEn: string | null
  isActive: boolean
  showInHeader: boolean
  showInFooter: boolean
  sortOrder: number
  coverImage: string | null
  pageType: "DEFAULT" | "LANDING" | "INFO"
  isSystem: boolean
}

/**
 * Resolves a manager-created CMS page by slug. Returns null for reserved
 * routes, missing/inactive pages, and any backend/network error. Uncached
 * (no-store) so admin edits appear without a redeploy. A page is only returned
 * when it has real localized content (system-page shells are ignored here —
 * those slugs have their own dedicated routes).
 */
export async function fetchPublicPage(slug: string): Promise<PublicPage | null> {
  if (!isApiConfigured) return null
  if (isReservedSlug(slug)) return null
  try {
    const res = await fetch(`${API_BASE_URL}/api/pages/${encodeURIComponent(slug)}`, { cache: "no-store" })
    if (!res.ok) return null
    const data = (await res.json()) as { page?: PublicPage }
    const page = data?.page
    if (!page || !page.isActive) return null
    const hasContent = Boolean((page.contentUa + page.contentRu + page.contentEn).trim())
    return hasContent ? page : null
  } catch {
    return null
  }
}
