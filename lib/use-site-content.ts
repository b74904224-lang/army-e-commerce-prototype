"use client"

// Client hooks that fetch editable CMS content (pages + global settings) from
// the backend. Both hooks degrade gracefully: when the API is not configured
// or a request fails, they return `null`, and every consumer must fall back to
// its bundled static copy so the storefront always renders.

import useSWR from "swr"
import { swrFetcher, isApiConfigured } from "./api-client"

/* ------------------------------- Pages -------------------------------- */

export interface SitePageContent {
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
  showInHeader?: boolean
  showInFooter?: boolean
  sortOrder?: number
  coverImage?: string | null
  pageType?: "DEFAULT" | "LANDING" | "INFO"
  isSystem?: boolean
}

/** A page surfaced in the header/footer/mobile/quick-link navigation. */
export interface NavPage {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  navLabelUa: string | null
  navLabelRu: string | null
  navLabelEn: string | null
  showInHeader: boolean
  showInFooter: boolean
  showInMobileMenu: boolean
  showInQuickLinks: boolean
  headerGroup: string | null
  footerGroup: string | null
  sortOrder: number
}

/**
 * Fetches the manager-controlled navigation pages (header/footer). Returns an
 * empty list while loading or when the API is unavailable, so the storefront's
 * built-in navigation always renders regardless of backend state.
 */
export function useNavPages(): { pages: NavPage[]; isLoading: boolean } {
  const { data, isLoading } = useSWR<{ pages: NavPage[] }>(
    isApiConfigured ? "/api/pages/nav" : null,
    swrFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  return { pages: data?.pages ?? [], isLoading }
}

/**
 * Fetches a single editable page override by slug. Returns `null` while
 * loading, when unavailable, or when the page has no custom content yet — in
 * all of those cases the caller keeps showing its bundled fallback copy.
 */
export function useSitePage(slug: string): { page: SitePageContent | null; isLoading: boolean } {
  const { data, isLoading } = useSWR<{ page: SitePageContent }>(
    isApiConfigured ? `/api/pages/${slug}` : null,
    swrFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  const page = data?.page ?? null
  // Only treat the row as an override once it actually has localized content.
  const hasContent =
    !!page && (page.contentUa.trim() || page.contentRu.trim() || page.contentEn.trim()).length > 0
  return { page: hasContent ? page : null, isLoading }
}

/* ----------------------------- Settings ------------------------------- */

export interface SiteSettingsContent {
  phone: string
  email: string
  addressUa: string
  addressRu: string
  addressEn: string
  workingHoursUa: string
  workingHoursRu: string
  workingHoursEn: string
  instagramUrl: string
  facebookUrl: string
  telegramUrl: string
  tiktokUrl: string
  logoUrl: string
  faviconUrl: string
}

/**
 * Fetches global site settings. Returns `null` while loading or when
 * unavailable so callers fall back to their hardcoded defaults.
 */
export function useSiteSettings(): { settings: SiteSettingsContent | null; isLoading: boolean } {
  const { data, isLoading } = useSWR<{ settings: SiteSettingsContent }>(
    isApiConfigured ? "/api/settings" : null,
    swrFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  return { settings: data?.settings ?? null, isLoading }
}
