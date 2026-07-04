// Category repository with a DATABASE-or-FILE fallback (mirrors products.ts).
//
// The public catalog keeps working with or without a database:
//   1. If the DB is configured, reachable and the categories table has active
//      rows -> serve those (this is what admin edits/renames flow through).
//   2. Otherwise -> derive the category list from the bundled file catalog so
//      the storefront always has its sections.
//
// Product.category stays a plain slug string; this module only resolves the
// editable localized labels / image / ordering / visibility for each slug.

import { withDb } from "../lib/db.js"
import { products as fileProducts } from "../data/products.js"

/** Public, frontend-facing category shape (matches lib/catalog.ts `Category`). */
export interface PublicCategory {
  id: string // == slug
  name: string // English label
  nameUa: string
  nameRu: string
  image: string
  descriptionUa?: string
  descriptionRu?: string
  description?: string
}

interface CategoryRow {
  id: string
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  descriptionUa: string
  descriptionRu: string
  descriptionEn: string
  image: string | null
  isActive: boolean
  sortOrder: number
}

// Explicit English label + preview image for the known sections (the file
// catalog only carries UA/RU labels on products).
const CATEGORY_META: Record<string, { name: string; image: string }> = {
  "roll-mats": {
    name: "Roll Mats Army",
    image: "/images/products-real/army-l1-standard/preview-00114.webp",
  },
  "folding-mats": {
    name: "Folding Mats & Mattresses Army",
    image: "/images/products-real/folding-mat-cover/main-real.webp",
  },
  "field-seats": {
    name: "Field Seats Army",
    image: "/images/products-real/field-seat-2x-folding/gallery-2.webp",
  },
  "sleeping-bags": {
    name: "Army sleeping bags",
    image: "/images/products-real/sleeping-bags/green/main.webp",
  },
}

function slugToTitle(slug: string): string {
  return slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

/** Categories derived from the bundled file catalog (durable fallback). */
function fileCategories(): PublicCategory[] {
  const seen = new Map<string, { nameUa: string; nameRu: string }>()
  for (const p of fileProducts) {
    if (p.category && !seen.has(p.category)) {
      seen.set(p.category, { nameUa: p.categoryUa, nameRu: p.categoryRu })
    }
  }
  const out: PublicCategory[] = []
  for (const [slug, labels] of seen) {
    const meta = CATEGORY_META[slug]
    out.push({
      id: slug,
      name: meta?.name ?? slugToTitle(slug),
      nameUa: labels.nameUa || slugToTitle(slug),
      nameRu: labels.nameRu || slugToTitle(slug),
      image: meta?.image ?? "",
    })
  }
  return out
}

function rowToPublic(row: CategoryRow): PublicCategory {
  return {
    id: row.slug,
    name: row.titleEn,
    nameUa: row.titleUa,
    nameRu: row.titleRu,
    image: row.image ?? CATEGORY_META[row.slug]?.image ?? "",
    descriptionUa: row.descriptionUa || undefined,
    descriptionRu: row.descriptionRu || undefined,
    description: row.descriptionEn || undefined,
  }
}

/**
 * Public category list for the storefront. Active DB categories first (ordered),
 * falling back to the bundled file catalog when the DB is empty/unavailable.
 */
export async function getPublicCategories(): Promise<PublicCategory[]> {
  const rows = await withDb<CategoryRow[] | null>(
    async (db) =>
      (await db.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { titleUa: "asc" }],
      })) as unknown as CategoryRow[],
    null,
    "categories.findMany",
  )
  if (rows && rows.length > 0) return rows.map(rowToPublic)
  return fileCategories()
}

/**
 * Resolves a slug -> localized label map used to reconstruct product
 * categoryUa/categoryRu. Includes ALL DB categories (active or not) overlaid on
 * the file-derived labels, so renamed categories reflect on products too.
 */
export async function getCategoryLabelMap(): Promise<
  Map<string, { ua: string; ru: string; en: string }>
> {
  const map = new Map<string, { ua: string; ru: string; en: string }>()
  // File-derived defaults first.
  for (const c of fileCategories()) {
    map.set(c.id, { ua: c.nameUa, ru: c.nameRu, en: c.name })
  }
  // DB overlay (authoritative when present).
  const rows = await withDb<CategoryRow[] | null>(
    async (db) => (await db.category.findMany()) as unknown as CategoryRow[],
    null,
    "categories.labels",
  )
  if (rows) {
    for (const r of rows) {
      map.set(r.slug, { ua: r.titleUa, ru: r.titleRu, en: r.titleEn })
    }
  }
  return map
}
