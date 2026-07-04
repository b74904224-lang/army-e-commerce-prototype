// One-time, SAFE repair for product media/text in PostgreSQL.
//
// Why this exists:
//   Production product rows had their media (mainImage/images/variantImages)
//   and some titles overwritten/corrupted by earlier seed + CMS runs. The file
//   catalog in src/data/products.ts is the canonical, hand-curated source of
//   truth again, so this script pushes the correct media/text back into the DB
//   WITHOUT touching anything else.
//
// Run (dry-run, prints what WOULD change, writes nothing):
//   pnpm repair:product-media
//
// Apply the changes for real:
//   pnpm repair:product-media -- --apply
//
// Safety guarantees:
//   * Connects through DATABASE_URL (standard Prisma client).
//   * Matches existing rows BY SLUG only. Never creates or deletes products.
//   * Only ever writes these fields, and only when they actually differ from
//     the canonical catalog:
//         titleUa/titleRu/titleEn
//         descriptionUa/descriptionRu/descriptionEn
//         mainImage, images, variantImages, variantOptions, specs
//   * NEVER touches: price, priceMode, currency, category, subcategory,
//     isActive, sortOrder, isNew, newSortOrder, SEO meta, orders, users,
//     categories, pages, settings.
//   * Dry-run by default. Writes only with the explicit --apply flag.

import "dotenv/config"
import { PrismaClient } from "@prisma/client"
import { products } from "../src/data/products.js"

const prisma = new PrismaClient()

const APPLY = process.argv.includes("--apply")

/** Stable stringify for comparing JSON columns regardless of key order. */
function stable(value: unknown): string {
  const seen = new WeakSet()
  const norm = (v: any): any => {
    if (v && typeof v === "object") {
      if (seen.has(v)) return v
      seen.add(v)
      if (Array.isArray(v)) return v.map(norm)
      return Object.keys(v)
        .sort()
        .reduce((acc: Record<string, any>, k) => {
          acc[k] = norm(v[k])
          return acc
        }, {})
    }
    return v
  }
  return JSON.stringify(norm(value))
}

function jsonEqual(a: unknown, b: unknown): boolean {
  return stable(a) === stable(b)
}

interface FieldChange {
  field: string
  from: unknown
  to: unknown
}

async function main() {
  console.log(
    `[repair] Mode: ${APPLY ? "APPLY (writing changes)" : "DRY-RUN (no writes — pass --apply to persist)"}`,
  )

  let repaired = 0
  let unchanged = 0
  let missing = 0

  for (const p of products) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } })
    if (!existing) {
      // Repair never creates products — that is the seed's job.
      missing++
      console.log(`[repair] Not in DB, skipping (seed can create it): ${p.slug}`)
      continue
    }

    // Canonical media/text values from the hand-curated file catalog.
    const canonical = {
      titleUa: p.nameUa,
      titleRu: p.nameRu,
      titleEn: p.name,
      descriptionUa: p.descriptionUa ?? "",
      descriptionRu: p.descriptionRu ?? "",
      descriptionEn: p.description ?? "",
      mainImage: p.images?.[0] ?? null,
      images: p.images ?? [],
      variantOptions: p.variants ?? [],
      variantImages: p.variantImages ?? {},
      specs: {
        en: p.specifications ?? {},
        ua: p.specificationsUa ?? {},
        ru: p.specificationsRu ?? {},
      },
    }

    const changes: FieldChange[] = []
    const push = (field: keyof typeof canonical, isJson = false) => {
      const next = canonical[field]
      const current = (existing as Record<string, unknown>)[field]
      const differs = isJson ? !jsonEqual(current, next) : current !== next
      if (differs) changes.push({ field, from: current, to: next })
    }

    push("titleUa")
    push("titleRu")
    push("titleEn")
    push("descriptionUa")
    push("descriptionRu")
    push("descriptionEn")
    push("mainImage")
    push("images", true)
    push("variantOptions", true)
    push("variantImages", true)
    push("specs", true)

    if (changes.length === 0) {
      unchanged++
      continue
    }

    repaired++
    console.log(`\n[repair] ${p.slug} — ${changes.length} field(s) to repair:`)
    console.log(`  mainImage:`)
    console.log(`    old: ${existing.mainImage ?? "(none)"}`)
    console.log(`    new: ${canonical.mainImage ?? "(none)"}`)
    const fieldNames = changes.map((c) => c.field).join(", ")
    console.log(`  fields: ${fieldNames}`)

    if (APPLY) {
      const updateData: Record<string, unknown> = {}
      for (const c of changes) updateData[c.field] = c.to as never
      await prisma.product.update({ where: { slug: p.slug }, data: updateData })
      console.log(`  -> updated.`)
    }
  }

  console.log(
    `\n[repair] Summary: ${repaired} product(s) ${APPLY ? "repaired" : "would be repaired"}, ` +
      `${unchanged} already correct, ${missing} not in DB (total canonical ${products.length}).`,
  )
  if (!APPLY && repaired > 0) {
    console.log(`[repair] DRY-RUN only — re-run with:  pnpm repair:product-media -- --apply`)
  }
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (err) => {
    console.error("[repair] Failed:", err)
    await prisma.$disconnect()
    process.exit(1)
  })
