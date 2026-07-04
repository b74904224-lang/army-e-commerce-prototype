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
//         mainImage        (only when local AND canonical is non-empty)
//         images           (only when canonical is non-empty AND the DB gallery
//                           has no admin uploads)
//         variantImages    (ONLY when canonical is non-empty; never replaced
//                           with {}; never overwritten if the DB value has
//                           admin uploads)
//         titleUa/Ru/En    (ONLY when the current DB value contains "�" U+FFFD)
//   * NEVER erases variantImages: a non-empty DB value is preserved and the
//     script prints "SKIP variantImages: existing DB value is non-empty and
//     canonical is empty".
//   * NEVER deletes admin-uploaded images (https://api.armytak.com/uploads/...).
//   * NEVER touches: descriptionUa/Ru/En, specs, variantOptions, price,
//     priceMode, currency, category, subcategory, isActive, sortOrder, isNew,
//     newSortOrder, SEO meta, orders, users, categories, pages, settings.
//   * Plans all writes first; if ANY safety assertion fails the whole run aborts
//     with a non-zero exit and writes NOTHING (no partial updates).
//   * Dry-run by default. Writes only with the explicit --apply flag.

import "dotenv/config"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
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

/**
 * Admin-uploaded images live at this remote host. They are curated in the admin
 * panel and MUST be preserved — the repair must never delete or overwrite them.
 */
const ADMIN_UPLOAD_PREFIX = "https://api.armytak.com/uploads/products/"
const isAdminUpload = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith(ADMIN_UPLOAD_PREFIX)

/** Legacy placeholder path that must never remain in repaired media. */
const isPlaceholder = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("/images/products/")

/** Collect every string path inside an images array or a variantImages map. */
function collectPaths(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string")
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap(collectPaths)
  }
  if (typeof value === "string") return [value]
  return []
}

/** True if any path in the value is an admin-uploaded remote image. */
const containsAdminUpload = (value: unknown): boolean => collectPaths(value).some(isAdminUpload)

/** True if the variantImages value has at least one image entry. */
function isNonEmptyVariantImages(value: unknown): boolean {
  if (!value || typeof value !== "object") return false
  return Object.values(value as Record<string, unknown>).some(
    (arr) => Array.isArray(arr) && arr.length > 0,
  )
}

/** A field that was intentionally NOT changed, with the reason why. */
interface FieldSkip {
  field: string
  reason: string
}

/**
 * Abort the ENTIRE run with a non-zero exit and no writes. Because all changes
 * are planned first and only applied after every product passes validation, a
 * fatal here guarantees the database is never partially modified.
 */
function fatal(message: string): never {
  throw new Error(`SAFETY ABORT — ${message}`)
}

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

/** The minimal shape of a DB row the planner needs. */
export interface ExistingRow {
  mainImage: unknown
  images: unknown
  variantImages: unknown
  titleUa: unknown
  titleRu: unknown
  titleEn: unknown
}

/** The minimal shape of a canonical catalog product the planner needs. */
export interface CanonicalProduct {
  slug: string
  name: string
  nameUa: string
  nameRu: string
  images?: string[]
  variantImages?: Record<string, string[]>
}

/**
 * PURE decision function (no DB, no I/O) that determines what a single product
 * row should have repaired. Exported so it can be unit-tested against the exact
 * production values that previously triggered the destructive `variantImages ->
 * {}` bug. Returns the concrete field changes plus the fields that were
 * intentionally left alone (with reasons).
 */
export function planProductMediaRepair(
  existing: ExistingRow,
  p: CanonicalProduct,
): { changes: FieldChange[]; skips: FieldSkip[] } {
  const canonicalMainImage = p.images?.[0] ?? null
  const canonicalImages = p.images ?? []
  const canonicalVariantImages = p.variantImages ?? {}

  const changes: FieldChange[] = []
  const skips: FieldSkip[] = []

  // --- mainImage --- preserve admin uploads; only repair local ones.
  if (existing.mainImage === canonicalMainImage) {
    // already correct
  } else if (isAdminUpload(existing.mainImage)) {
    skips.push({ field: "mainImage", reason: "existing DB value is an admin-uploaded image" })
  } else if (!canonicalMainImage) {
    skips.push({ field: "mainImage", reason: "canonical value is empty" })
  } else {
    changes.push({ field: "mainImage", from: existing.mainImage, to: canonicalMainImage })
  }

  // --- images --- never drop admin uploads, never empty out a gallery.
  if (jsonEqual(existing.images, canonicalImages)) {
    // already correct
  } else if (containsAdminUpload(existing.images)) {
    skips.push({ field: "images", reason: "existing DB gallery contains admin-uploaded image(s)" })
  } else if (canonicalImages.length === 0) {
    skips.push({ field: "images", reason: "canonical gallery is empty" })
  } else {
    changes.push({ field: "images", from: existing.images, to: canonicalImages })
  }

  // --- variantImages (the critical fix) ---
  //  * Never replace a non-empty DB value with {} (canonical empty).
  //  * Never overwrite admin-uploaded variant images.
  //  * Only write canonical when it is non-empty AND differs.
  if (jsonEqual(existing.variantImages, canonicalVariantImages)) {
    // already correct
  } else if (!isNonEmptyVariantImages(canonicalVariantImages)) {
    if (isNonEmptyVariantImages(existing.variantImages)) {
      skips.push({
        field: "variantImages",
        reason: "existing DB value is non-empty and canonical is empty",
      })
    }
    // else: both empty → nothing to do
  } else if (containsAdminUpload(existing.variantImages)) {
    skips.push({ field: "variantImages", reason: "existing DB value contains admin-uploaded image(s)" })
  } else {
    changes.push({
      field: "variantImages",
      from: existing.variantImages,
      to: canonicalVariantImages,
    })
  }

  // --- Titles: repaired ONLY when the stored value is corrupted with "�" ---
  if (isCorrupted(existing.titleUa)) changes.push({ field: "titleUa", from: existing.titleUa, to: p.nameUa })
  if (isCorrupted(existing.titleRu)) changes.push({ field: "titleRu", from: existing.titleRu, to: p.nameRu })
  if (isCorrupted(existing.titleEn)) changes.push({ field: "titleEn", from: existing.titleEn, to: p.name })

  return { changes, skips }
}

/**
 * Safety assertions (rule 8). Throws (aborting the whole run, no writes) if any
 * proposed change is unsafe. Pure except for on-disk file existence checks.
 */
export function assertChangesSafe(slug: string, changes: FieldChange[]): void {
  for (const c of changes) {
    if (c.field === "variantImages") {
      if (isNonEmptyVariantImages(c.from) && !isNonEmptyVariantImages(c.to)) {
        fatal(`${slug}: refusing to replace non-empty variantImages with an empty value.`)
      }
    }
    if (c.field === "images" || c.field === "variantImages") {
      const expectedFolder = SINGLE_FOLDER_PRODUCTS[slug]
      for (const path of collectPaths(c.to)) {
        if (isAdminUpload(path)) continue // remote uploads are allowed as-is
        if (isPlaceholder(path)) {
          fatal(`${slug}: repaired ${c.field} still contains a placeholder path: ${path}`)
        }
        if (!existsSync(resolve(PUBLIC_DIR, `.${path}`))) {
          fatal(`${slug}: repaired ${c.field} points to a missing file: ${path}`)
        }
        if (expectedFolder && !path.startsWith(expectedFolder)) {
          fatal(`${slug}: repaired ${c.field} pulls a photo from another product folder: ${path}`)
        }
      }
    }
    if (c.field === "mainImage" && typeof c.to === "string") {
      if (isPlaceholder(c.to)) fatal(`${slug}: repaired mainImage is a placeholder path: ${c.to}`)
      if (!isAdminUpload(c.to) && !existsSync(resolve(PUBLIC_DIR, `.${c.to}`))) {
        fatal(`${slug}: repaired mainImage points to a missing file: ${c.to}`)
      }
    }
  }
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

  // Planned writes are collected here and only executed AFTER every product has
  // passed validation, so a safety abort can never leave the DB half-updated.
  const plannedWrites: { slug: string; data: Record<string, unknown> }[] = []

  for (const p of products) {
    if (ONLY_SLUGS && !ONLY_SLUGS.has(p.slug)) continue

    const existing = await prisma.product.findUnique({ where: { slug: p.slug } })
    if (!existing) {
      // Repair never creates products — that is the seed's job.
      missing++
      console.log(`[repair] Not in DB, skipping (seed can create it): ${p.slug}`)
      continue
    }

    // Decide what to change (pure) and validate it (aborts run if unsafe).
    const { changes, skips } = planProductMediaRepair(existing, p)
    assertChangesSafe(p.slug, changes)

    // --- Report (rule 7): always print slug, changes, and skip reasons --------
    if (changes.length === 0 && skips.length === 0) {
      unchanged++
      continue
    }

    if (changes.length > 0) repaired++
    const fieldNames = changes.map((c) => c.field).join(", ") || "(none)"
    console.log(`\n[repair] ${p.slug} — ${changes.length} field(s) to repair: ${fieldNames}`)
    for (const c of changes) {
      if (c.field === "images" || c.field === "variantImages") {
        // Show the full before/after so the operator can confirm exactly which
        // stray photos are being removed and that only correct paths remain.
        console.log(`  CHANGE ${c.field}:`)
        console.log(`    old: ${JSON.stringify(c.from ?? null)}`)
        console.log(`    new: ${JSON.stringify(c.to ?? null)}`)
      } else {
        console.log(`  CHANGE ${c.field}:`)
        console.log(`    old: ${String(c.from ?? "(none)")}`)
        console.log(`    new: ${String(c.to ?? "(none)")}`)
      }
    }
    for (const s of skips) {
      console.log(`  SKIP ${s.field}: ${s.reason}`)
    }

    if (changes.length > 0) {
      const updateData: Record<string, unknown> = {}
      for (const c of changes) updateData[c.field] = c.to as never
      plannedWrites.push({ slug: p.slug, data: updateData })
    }
  }

  // All products validated with no safety abort — now it is safe to write.
  if (APPLY) {
    for (const w of plannedWrites) {
      await prisma.product.update({ where: { slug: w.slug }, data: w.data })
      console.log(`[repair] updated ${w.slug} (${Object.keys(w.data).join(", ")})`)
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

// Only run when executed directly (not when imported by the test file).
const isDirectRun = import.meta.url === pathToFileURL(process.argv[1] ?? "").href
if (isDirectRun) {
  main()
    .then(async () => {
      await prisma.$disconnect()
    })
    .catch(async (err) => {
      console.error("[repair] Failed:", err)
      await prisma.$disconnect()
      process.exit(1)
    })
}
