// Product repository with a DATABASE-or-FILE fallback.
//
// Public catalog resolution order (see spec):
//   1. If DATABASE_URL is set AND the DB is reachable AND the Product table has
//      at least one active row  -> serve from PostgreSQL.
//   2. Otherwise (no URL, unreachable, empty table, or any Prisma error)
//      -> serve the bundled file catalog from ../data/products.ts.
//
// The file catalog (products) is intentionally kept as the durable fallback and
// as the source used by the order pricing logic. Never remove it.

import { withDb } from "../lib/db.js"
import { products as fileProducts, type Product, type ProductVariantGroup } from "../data/products.js"
import { getCategoryLabelMap } from "./categories.js"
import { sanitizeVariantPrices, hasVariantPrices } from "../lib/variantPricing.js"

/** Shape of a row in the Prisma `products` table (only the fields we read). */
interface ProductRow {
  id: string
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  descriptionUa: string
  descriptionRu: string
  descriptionEn: string
  category: string
  subcategory: string | null
  price: number | null
  priceMode: "REQUEST" | "FIXED"
  mainImage: string | null
  images: unknown
  variantOptions: unknown
  variantImages: unknown
  variantPrices: unknown
  specs: unknown
  isActive: boolean
  sortOrder: number
  isNew: boolean
  newSortOrder: number
}

// Localized category label lookup, derived from the bundled catalog. Lets us
// reconstruct categoryUa/categoryRu (absent from the DB schema) for DB-served
// products without bloating the schema. Brand-new categories fall back to the
// raw slug.
const categoryLabels = new Map<string, { ua: string; ru: string }>()
for (const p of fileProducts) {
  if (!categoryLabels.has(p.category)) {
    categoryLabels.set(p.category, { ua: p.categoryUa, ru: p.categoryRu })
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []
}

function asRecord(value: unknown): Record<string, string> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === "string") out[k] = v
    }
    return out
  }
  return {}
}

/** Coerces a variantImages JSON value into Record<optionId, string[]>. */
function asVariantImages(value: unknown): Record<string, string[]> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const out: Record<string, string[]> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const arr = asStringArray(v)
      if (arr.length > 0) out[k] = arr
    }
    return out
  }
  return {}
}

/** Maps a DB product row to the API `Product` contract (identical to file shape). */
function dbRowToProduct(
  row: ProductRow,
  labelMap?: Map<string, { ua: string; ru: string; en: string }>,
): Product {
  const labels = labelMap?.get(row.category) ?? categoryLabels.get(row.category)
  const images = asStringArray(row.images)
  const specsRaw = (row.specs ?? {}) as Record<string, unknown>
  const variants = Array.isArray(row.variantOptions)
    ? (row.variantOptions as ProductVariantGroup[])
    : undefined
  const variantImages = asVariantImages(row.variantImages)
  const variantPrices = sanitizeVariantPrices(row.variantPrices)

  return {
    id: row.id,
    slug: row.slug,
    name: row.titleEn,
    nameUa: row.titleUa,
    nameRu: row.titleRu,
    // price on request is represented as 0 so the frontend shows "Ціна за запитом".
    price: row.priceMode === "FIXED" && typeof row.price === "number" ? row.price : 0,
    category: row.category,
    categoryUa: labels?.ua ?? row.category,
    categoryRu: labels?.ru ?? row.category,
    description: row.descriptionEn,
    descriptionUa: row.descriptionUa,
    descriptionRu: row.descriptionRu,
    specifications: asRecord(specsRaw.en),
    specificationsUa: asRecord(specsRaw.ua),
    specificationsRu: asRecord(specsRaw.ru),
    images: images.length > 0 ? images : row.mainImage ? [row.mainImage] : [],
    inStock: row.isActive,
    isNew: row.isNew === true,
    newSortOrder: typeof row.newSortOrder === "number" ? row.newSortOrder : 0,
    ...(variants && variants.length > 0 ? { variants } : {}),
    ...(Object.keys(variantImages).length > 0 ? { variantImages } : {}),
    ...(hasVariantPrices(variantPrices) ? { variantPrices } : {}),
  }
}

/**
 * Returns the public catalog. Prefers active DB products; falls back to the
 * bundled file catalog whenever the DB is unavailable or empty.
 */
export async function getCatalog(): Promise<Product[]> {
  const rows = await withDb<ProductRow[] | null>(
    async (db) =>
      (await db.product.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      })) as unknown as ProductRow[],
    null,
    "products.findMany",
  )
  if (rows && rows.length > 0) {
    // Overlay editable DB category labels so renamed categories reflect here too.
    const labelMap = await getCategoryLabelMap()
    return rows.map((r) => dbRowToProduct(r, labelMap))
  }
  return fileProducts
}

/**
 * Finds a single product by id OR slug, DB first then file fallback.
 *
 * The slug fallback is ADDITIVE: admin-created products have cuid ids while
 * legacy links and older order payloads may reference the slug. Trying the
 * slug in the DB (before falling back to the bundled file catalog) makes sure
 * a DB-managed product is never shadowed by its stale file twin.
 */
export async function getProductById(id: string): Promise<Product | undefined> {
  const row = await withDb<ProductRow | null>(
    async (db) => (await db.product.findUnique({ where: { id } })) as unknown as ProductRow | null,
    null,
    "products.findUnique",
  )
  if (row) {
    const labelMap = await getCategoryLabelMap()
    return dbRowToProduct(row, labelMap)
  }
  const bySlug = await withDb<ProductRow | null>(
    async (db) => (await db.product.findUnique({ where: { slug: id } })) as unknown as ProductRow | null,
    null,
    "products.findUniqueBySlug",
  )
  if (bySlug) {
    const labelMap = await getCategoryLabelMap()
    return dbRowToProduct(bySlug, labelMap)
  }
  return fileProducts.find((p) => p.id === id || p.slug === id)
}
