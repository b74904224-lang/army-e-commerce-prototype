// One-time, SAFE, MINIMAL repair for product media in PostgreSQL.
//
// Why this exists:
//   Production product rows had their media (mainImage/images/variantImages)
//   overwritten by earlier seed runs, and a few titles were byte-corrupted
//   (they contain the U+FFFD "�" replacement character). The file catalog in
//   src/data/products.ts is the canonical, hand-curated source of truth, so
//   this script pushes ONLY the correct media back into the DB — plus it fixes
//   titles, but ONLY when the stored title is actually corrupted with "�".
//
// Run (dry-run, prints what WOULD change, writes nothing):
//   pnpm repair:product-media
//
// Apply the changes for real:
//   pnpm repair:product-media -- --apply
//
// Repair only specific products (safe, targeted):
//   pnpm repair:product-media -- --only=field-mattress,seat-standard --apply
//
// A read-only PREFLIGHT runs first (no DB needed): it fails fast if any
// canonical image is missing on disk or if a "single-folder" product (the field
// mattress / field seats) references a photo from another product's folder.
//
// Safety guarantees:
//   * Connects through DATABASE_URL (standard Prisma client).
//   * Matches existing rows BY SLUG only. Never creates or deletes products.
//   * Only ever writes these fields:
//         mainImage, images, variantImages   (always, when they differ)
//         titleUa/titleRu/titleEn            (ONLY when the current DB value
//                                             contains the "�" U+FFFD char)
//   * NEVER touches: descriptionUa/Ru/En, specs, variantOptions, price,
//     priceMode, currency, category, subcategory, isActive, sortOrder, isNew,
//     newSortOrder, SEO meta, orders, users, categories, pages, settings.
//   * Dry-run by default. Writes only with the explicit --apply flag.

import "dotenv/config"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { PrismaClient } from "@prisma/client"
import { products } from "../src/data/products.js"

const prisma = new PrismaClient()

const APPLY = process.argv.includes("--apply")

// Optional targeted repair: `--only=slug1,slug2` limits the run to specific
// products (e.g. `--only=field-mattress,seat-standard`). Omit to process all.
const onlyArg = process.argv.find((a) => a.startsWith("--only="))
const ONLY_SLUGS = onlyArg
  ? new Set(
      onlyArg
        .slice("--only=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
  : null

// Products whose gallery must stay inside a single dedicated folder. This lets
// the preflight catch the exact class of bug this repair fixes: a photo from a
// different product (roll mat, gym mat, another seat, a cover) leaking into the
// gallery. Roll mats / sleeping bags are intentionally excluded because they
// legitimately span per-variant subfolders.
const SINGLE_FOLDER_PRODUCTS: Record<string, string> = {
  "field-mattress": "/images/products-real/field-folding-mattress/",
  "seat-2section": "/images/products-real/field-seat-2x-folding/",
  "seat-molle": "/images/products-real/field-seat-molle/",
  "seat-standard": "/images/products-real/field-seat-standard/",
  "seat-standard-plus": "/images/products-real/field-seat-standard-plus/",
  "seat-insulated": "/images/products-real/field-seat-insulated/",
  "seat-insulated-l1": "/images/products-real/field-seat-insulated-l1/",
  "seat-insulated-l2": "/images/products-real/field-seat-insulated-l2/",
}

// Where the Next.js app serves /images from, so we can confirm files exist.
const PUBLIC_DIR = resolve(process.cwd(), "..", "public")

/**
 * Read-only preflight over the CANONICAL file catalog (no DB needed). Verifies:
 *   1. every image/variantImages path points to a file that exists on disk;
 *   2. single-folder products keep ALL their photos inside their own folder.
 * Returns the number of problems found (0 = clean). This is the programmatic
 * form of the task's validation checklist and prevents future regressions.
 */
function validateCanonicalMedia(): number {
  let problems = 0
  for (const p of products) {
    if (ONLY_SLUGS && !ONLY_SLUGS.has(p.slug)) continue

    const allPaths = [
      ...(p.images ?? []),
      ...Object.values(p.variantImages ?? {}).flat(),
    ]
    const expectedFolder = SINGLE_FOLDER_PRODUCTS[p.slug]

    for (const path of allPaths) {
      // Missing file on disk.
      if (path.startsWith("/") && !existsSync(resolve(PUBLIC_DIR, `.${path}`))) {
        console.error(`[repair] VALIDATION: missing file for ${p.slug}: ${path}`)
        problems++
      }
      // Photo from outside the product's dedicated folder.
      if (expectedFolder && !path.startsWith(expectedFolder)) {
        console.error(
          `[repair] VALIDATION: ${p.slug} references a photo outside ${expectedFolder}: ${path}`,
        )
        problems++
      }
    }
  }
  if (problems === 0) {
    console.log("[repair] Preflight OK: all canonical media exists and stays within each product's folder.")
  } else {
    console.error(`[repair] Preflight FAILED with ${problems} problem(s) in the file catalog — fix products.ts first.`)
  }
  return problems
}

/** The Unicode replacement character that marks a byte-corrupted title. */
const REPLACEMENT_CHAR = "\uFFFD"
const isCorrupted = (value: unknown): boolean =>
  typeof value === "string" && value.includes(REPLACEMENT_CHAR)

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
  console.log(`[repair] Scope: mainImage, images, variantImages + "�"-corrupted titles only.`)
  if (ONLY_SLUGS) console.log(`[repair] Filter: only ${[...ONLY_SLUGS].join(", ")}`)

  // Preflight validates the canonical catalog on disk before touching the DB.
  // If the source itself is wrong, abort so we never push bad media.
  if (validateCanonicalMedia() > 0) {
    process.exitCode = 1
    return
  }

  let repaired = 0
  let unchanged = 0
  let missing = 0

  for (const p of products) {
    if (ONLY_SLUGS && !ONLY_SLUGS.has(p.slug)) continue

    const existing = await prisma.product.findUnique({ where: { slug: p.slug } })
    if (!existing) {
      // Repair never creates products — that is the seed's job.
      missing++
      console.log(`[repair] Not in DB, skipping (seed can create it): ${p.slug}`)
      continue
    }

    // Canonical media values from the hand-curated file catalog.
    const canonicalMainImage = p.images?.[0] ?? null
    const canonicalImages = p.images ?? []
    const canonicalVariantImages = p.variantImages ?? {}

    const changes: FieldChange[] = []

    // --- Media: always repaired when it differs from the canonical catalog ---
    if (existing.mainImage !== canonicalMainImage) {
      changes.push({ field: "mainImage", from: existing.mainImage, to: canonicalMainImage })
    }
    if (!jsonEqual(existing.images, canonicalImages)) {
      changes.push({ field: "images", from: existing.images, to: canonicalImages })
    }
    if (!jsonEqual(existing.variantImages, canonicalVariantImages)) {
      changes.push({ field: "variantImages", from: existing.variantImages, to: canonicalVariantImages })
    }

    // --- Titles: repaired ONLY when the stored value is corrupted with "�" ---
    // A clean (admin-edited) title is never overwritten.
    if (isCorrupted(existing.titleUa)) {
      changes.push({ field: "titleUa", from: existing.titleUa, to: p.nameUa })
    }
    if (isCorrupted(existing.titleRu)) {
      changes.push({ field: "titleRu", from: existing.titleRu, to: p.nameRu })
    }
    if (isCorrupted(existing.titleEn)) {
      changes.push({ field: "titleEn", from: existing.titleEn, to: p.name })
    }

    if (changes.length === 0) {
      unchanged++
      continue
    }

    repaired++
    const fieldNames = changes.map((c) => c.field).join(", ")
    console.log(`\n[repair] ${p.slug} — ${changes.length} field(s) to repair: ${fieldNames}`)
    for (const c of changes) {
      if (c.field === "images" || c.field === "variantImages") {
        // Show the full before/after so the operator can confirm exactly which
        // stray photos are being removed and that only correct paths remain.
        console.log(`  ${c.field}:`)
        console.log(`    old: ${JSON.stringify(c.from ?? null)}`)
        console.log(`    new: ${JSON.stringify(c.to ?? null)}`)
      } else {
        console.log(`  ${c.field}:`)
        console.log(`    old: ${String(c.from ?? "(none)")}`)
        console.log(`    new: ${String(c.to ?? "(none)")}`)
      }
    }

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
