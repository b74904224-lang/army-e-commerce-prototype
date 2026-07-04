"use client"

// Client hook that fetches the editable homepage content (CMS Phase 3) from the
// backend. It degrades gracefully: when the API is not configured or a request
// fails, every field is empty/null and each storefront component must fall back
// to its bundled static copy, so the homepage always renders.

import useSWR from "swr"
import { swrFetcher, isApiConfigured } from "./api-client"

/** A single homepage section, mirroring the backend DTO (close to DB columns). */
export interface HomepageSection {
  id: string
  type: "HERO" | "NEW_ARRIVALS" | "BENEFIT" | "BLOCK" | "FEATURED_CATEGORY"
  key: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  image: string | null
  buttonTextUa: string
  buttonTextRu: string
  buttonTextEn: string
  buttonUrl: string | null
  data: Record<string, unknown>
  isActive: boolean
  sortOrder: number
}

export interface HomepageContent {
  hero: HomepageSection | null
  newArrivals: HomepageSection | null
  benefits: HomepageSection[]
  blocks: HomepageSection[]
  featuredCategories: HomepageSection[]
}

const EMPTY: HomepageContent = {
  hero: null,
  newArrivals: null,
  benefits: [],
  blocks: [],
  featuredCategories: [],
}

/**
 * Fetches the public homepage content. Returns an all-empty payload while
 * loading or when the API is unavailable so every consumer keeps rendering its
 * bundled static fallback. SWR dedupes the request across all components.
 */
export function useHomepage(): { homepage: HomepageContent; isLoading: boolean } {
  const { data, isLoading } = useSWR<{ homepage: HomepageContent }>(
    isApiConfigured ? "/api/homepage" : null,
    swrFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  return { homepage: data?.homepage ?? EMPTY, isLoading }
}

type Lang = "ua" | "ru" | "en"
const SUFFIX: Record<Lang, "Ua" | "Ru" | "En"> = { ua: "Ua", ru: "Ru", en: "En" }

/**
 * Picks a localized field off a section for the current language, e.g.
 * `pickLang(section, "title", "ua")` returns `section.titleUa`. Returns "" when
 * the section is missing so callers can fall back to their static copy.
 */
export function pickLang(
  section: HomepageSection | null | undefined,
  prefix: "title" | "content" | "buttonText",
  language: Lang,
): string {
  if (!section) return ""
  const value = section[`${prefix}${SUFFIX[language]}` as keyof HomepageSection]
  return typeof value === "string" ? value : ""
}
