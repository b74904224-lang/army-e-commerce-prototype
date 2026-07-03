// Product repository with a database-or-file fallback.
//
// Read path used by GET /api/products:
//   - If DATABASE_URL is set, the DB is reachable AND the Product table is
//     non-empty  -> serve products from PostgreSQL.
//   - Otherwise (no DATABASE_URL, DB down, empty table, or any Prisma error)
//     -> serve the bundled file catalog (src/data/products.ts).
//
// The file catalog is NEVER removed: it is both the fallback and the seed
// source. Mapping is loss-less in BOTH directions so the API response shape is
// identical whether it comes from the DB or the file (cards, variants, prices,
// slugs and ids all match), which keeps the storefront working unchanged.

import { products as fileProducts, type Product } from "../data/products.js"
import { withDb } from "../lib/db.js"

/** Structural view of a `products` row (Json columns typed as unknown). */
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
  currency: string
  mainImage: string | null
  images: unknown
  variantOptions: unknown
  variantImages: unknown
  specs: unknown
  isActive: boolean
  sortOrder: number
}

type StringMap = Record<string, string>

interface SpecsBlob {
  ua?: StringMap
  ru?: StringMap
  en?: StringMap
  meta?: {
    categoryUa?: string
    categoryRu?: string
    inStock?: boolean
    isNew?: boolean
    originalPrice?: number | null
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? (value.filter((v) => typeof v === "string") as string[]) : []
}

/**
 * Maps a DB row back to the exact `/api/products` Product shape. The `id` and
 * `slug` are preserved from seeding, so server-side pricing (which reads the
 * file catalog by id) and static product pages (by slug) stay consistent.
 */
export function dbRowToProduct(row: ProductRow): Product {
  const specs = (row.specs && typeof row.specs === "object" ? row.specs : {}) as SpecsBlob
  const meta = specs.meta ?? {}
  const variants = Array.isArray(row.variantOptions) ? (row.variantOptions as Product["variants"]) : undefined

  const product: Product = {
    id: row.id,
    slug: row.slug,
    name: row.titleEn,
    nameUa: row.titleUa,
    nameRu: row.titleRu,
    price: typeof row.price === "number" ? row.price : 0,
    category: row.category,
    categoryUa: meta.categoryUa ?? row.category,
    categoryRu: meta.categoryRu ?? row.category,
    description: row.descriptionEn,
    descriptionUa: row.descriptionUa,
    descriptionRu: row.descriptionRu,
    specifications: specs.en ?? {},
    specificationsUa: specs.ua ?? {},
    specificationsRu: specs.ru ?? {},
    images: asStringArray(row.images),
    inStock: meta.inStock ?? row.isActive,
  }

  if (meta.originalPrice != null) product.originalPrice = meta.originalPrice
  if (meta.isNew) product.isNew = true
  if (variants && variants.length > 0) product.variants = variants

  return product
}

/**
 * Converts a file-catalog product into the column/JSON payload used to seed or
 * upsert the DB. Loss-less: `dbRowToProduct` reconstructs the original object.
 */
export function productToDbData(product: Product, sortOrder: number) {
  const hasPrice = typeof product.price === "number" && product.price > 0
  return {
    id: product.id,
    slug: product.slug,
    titleUa: product.nameUa,
    titleRu: product.nameRu,
    titleEn: product.name,
    descriptionUa: product.descriptionUa ?? "",
    descriptionRu: product.descriptionRu ?? "",
    descriptionEn: product.description ?? "",
    category: product.category,
    subcategory: null as string | null,
    price: typeof product.price === "number" ? product.price : null,
    priceMode: hasPrice ? ("FIXED" as const) : ("REQUEST" as const),
    currency: "UAH",
    mainImage: product.images?.[0] ?? null,
    images: product.images ?? [],
    variantOptions: product.variants ?? [],
    variantImages: {},
    specs: {
      ua: product.specificationsUa ?? {},
      ru: product.specificationsRu ?? {},
      en: product.specifications ?? {},
      meta: {
        categoryUa: product.categoryUa,
        categoryRu: product.categoryRu,
        inStock: product.inStock !== false,
        isNew: product.isNew ?? false,
        originalPrice: product.originalPrice ?? null,
      },
    },
    isActive: product.inStock !== false,
    sortOrder,
  }
}

/**
 * Full catalog for GET /api/products. Serves the DB when available and
 * populated; otherwise the bundled file catalog. Never throws.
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
  if (rows && rows.length > 0) return rows.map(dbRowToProduct)
  return fileProducts
}

/** Single product by id, DB-first with file fallback. Never throws. */
export async function getProductById(id: string): Promise<Product | undefined> {
  const row = await withDb<ProductRow | null>(
    async (db) => (await db.product.findUnique({ where: { id } })) as unknown as ProductRow | null,
    null,
    "products.findUnique",
  )
  if (row) return dbRowToProduct(row)
  return fileProducts.find((p) => p.id === id)
}
