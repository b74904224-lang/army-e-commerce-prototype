"use client"

// Fetches the storefront category sections from the backend (`/api/categories`)
// using SWR for caching + revalidation. Falls back to the bundled catalog
// categories when NEXT_PUBLIC_API_URL is not configured or the request fails,
// so the storefront always renders its sections.

import useSWR from "swr"
import { swrFetcher, isApiConfigured } from "./api-client"
import { CATEGORIES_ENDPOINT } from "./api"
import { categories as fallbackCategories, type Category } from "./catalog"

interface UseCategoriesResult {
  categories: Category[]
  isLoading: boolean
  isError: boolean
  /** True when data is served from the local fallback rather than the API. */
  isFallback: boolean
}

export function useCategories(): UseCategoriesResult {
  const { data, error, isLoading } = useSWR<Category[]>(
    isApiConfigured ? CATEGORIES_ENDPOINT : null,
    swrFetcher,
    {
      revalidateOnFocus: false,
      // Show the bundled sections instantly while the API request resolves.
      fallbackData: fallbackCategories,
      keepPreviousData: true,
    },
  )

  // When the API is not configured we never trigger a request; serve local data.
  if (!isApiConfigured) {
    return { categories: fallbackCategories, isLoading: false, isError: false, isFallback: true }
  }

  return {
    categories: data && data.length > 0 ? data : fallbackCategories,
    isLoading,
    isError: Boolean(error),
    isFallback: Boolean(error) || !data,
  }
}
