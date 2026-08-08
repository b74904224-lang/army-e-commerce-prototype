import { API_BASE_URL, isApiConfigured } from "./api-client"
import { PRODUCTS_ENDPOINT } from "./api"
import {
  products as fallbackProducts,
  getProductBySlug,
  type Product,
} from "./catalog"

export async function fetchServerProducts(): Promise<Product[]> {
  if (!isApiConfigured) return fallbackProducts

  try {
    const response = await fetch(`${API_BASE_URL}${PRODUCTS_ENDPOINT}`, {
      cache: "no-store",
    })

    if (!response.ok) return fallbackProducts

    const data = (await response.json()) as Product[]

    return Array.isArray(data) && data.length > 0
      ? data
      : fallbackProducts
  } catch {
    return fallbackProducts
  }
}

export async function resolveServerProduct(
  slug: string,
): Promise<Product | undefined> {
  const liveProducts = await fetchServerProducts()

  return liveProducts.find((product) => product.slug === slug)
    ?? getProductBySlug(slug)
}
