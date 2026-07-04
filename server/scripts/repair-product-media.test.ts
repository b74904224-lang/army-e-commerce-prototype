// Standalone test for the repair planner. No DB required.
// Run: pnpm test:repair   (or: tsx scripts/repair-product-media.test.ts)
//
// Proves the destructive bug is fixed: when the DB has admin-uploaded
// variantImages but the canonical catalog has none, the planner must SKIP
// (never emit a `variantImages -> {}` change).

import assert from "node:assert/strict"
import { planProductMediaRepair, type ExistingRow, type CanonicalProduct } from "./repair-product-media.js"

let passed = 0
const ok = (name: string) => {
  passed++
  console.log(`  ✓ ${name}`)
}

const ADMIN = "https://api.armytak.com/uploads/products/"

// ---------------------------------------------------------------------------
// 1) seat-2section: DB has admin-uploaded Pixel/Multicam variant images,
//    canonical has NONE. Must NOT change variantImages; must SKIP it.
// ---------------------------------------------------------------------------
{
  const existing: ExistingRow = {
    mainImage: `${ADMIN}seat-2section/main.jpg`,
    images: [`${ADMIN}seat-2section/1.jpg`],
    variantImages: {
      pixel: [`${ADMIN}seat-2section/pixel-1.jpg`],
      multicam: [`${ADMIN}seat-2section/multicam-1.jpg`],
    },
    titleUa: "Сидіння 2-секційне",
    titleRu: "Сиденье 2-секционное",
    titleEn: "2-section seat",
  }
  const canonical: CanonicalProduct = {
    slug: "seat-2section",
    name: "2-section seat",
    nameUa: "Сидіння 2-секційне",
    nameRu: "Сиденье 2-секционное",
    images: ["/images/products-real/field-seat-2x-folding/preview-1.webp"],
    variantImages: {}, // canonical has none
  }
  const { changes, skips } = planProductMediaRepair(existing, canonical)
  const vi = changes.find((c) => c.field === "variantImages")
  assert.equal(vi, undefined, "seat-2section must NOT produce a variantImages change")
  assert.ok(
    skips.some((s) => s.field === "variantImages" && /non-empty and canonical is empty/.test(s.reason)),
    "seat-2section must SKIP variantImages with the correct reason",
  )
  // Admin-uploaded mainImage + images must be preserved too.
  assert.equal(changes.find((c) => c.field === "mainImage"), undefined, "admin mainImage preserved")
  assert.equal(changes.find((c) => c.field === "images"), undefined, "admin images preserved")
  ok("seat-2section: admin variantImages preserved, no `new: {}`")
}

// ---------------------------------------------------------------------------
// 2) seat-molle: same scenario as above.
// ---------------------------------------------------------------------------
{
  const existing: ExistingRow = {
    mainImage: `${ADMIN}seat-molle/main.jpg`,
    images: [`${ADMIN}seat-molle/1.jpg`],
    variantImages: {
      pixel: [`${ADMIN}seat-molle/pixel-1.jpg`],
      multicam: [`${ADMIN}seat-molle/multicam-1.jpg`],
    },
    titleUa: "Сидіння MOLLE",
    titleRu: "Сиденье MOLLE",
    titleEn: "MOLLE seat",
  }
  const canonical: CanonicalProduct = {
    slug: "seat-molle",
    name: "MOLLE seat",
    nameUa: "Сидіння MOLLE",
    nameRu: "Сиденье MOLLE",
    images: ["/images/products-real/field-seat-molle/preview-1.webp"],
    variantImages: {},
  }
  const { changes, skips } = planProductMediaRepair(existing, canonical)
  assert.equal(changes.find((c) => c.field === "variantImages"), undefined)
  assert.ok(skips.some((s) => s.field === "variantImages"))
  ok("seat-molle: admin variantImages preserved, no `new: {}`")
}

// ---------------------------------------------------------------------------
// 3) seat-standard: DB has WRONG local variantImages, canonical has correct
//    non-empty ones → SHOULD change variantImages.
// ---------------------------------------------------------------------------
{
  const canonicalVI = {
    pixel: ["/images/products-real/field-seat-standard/gallery-00059.webp"],
    multicam: ["/images/products-real/field-seat-standard/gallery-00061.webp"],
  }
  const existing: ExistingRow = {
    mainImage: "/images/products/old-placeholder.webp",
    images: ["/images/products/old-placeholder.webp"],
    variantImages: { pixel: ["/images/products/wrong.webp"] },
    titleUa: "ok",
    titleRu: "ok",
    titleEn: "ok",
  }
  const canonical: CanonicalProduct = {
    slug: "seat-standard",
    name: "ok",
    nameUa: "ok",
    nameRu: "ok",
    images: ["/images/products-real/field-seat-standard/preview-00058.webp"],
    variantImages: canonicalVI,
  }
  const { changes } = planProductMediaRepair(existing, canonical)
  assert.ok(changes.find((c) => c.field === "variantImages"), "seat-standard should repair variantImages")
  assert.ok(changes.find((c) => c.field === "images"), "seat-standard should repair placeholder images")
  ok("seat-standard: wrong local variantImages replaced with canonical")
}

// ---------------------------------------------------------------------------
// 4) Corrupted title only: media already correct → only title changes.
// ---------------------------------------------------------------------------
{
  const imgs = ["/images/products-real/field-seat-standard/preview-00058.webp"]
  const existing: ExistingRow = {
    mainImage: imgs[0],
    images: imgs,
    variantImages: {},
    titleUa: "Сид\uFFFDння",
    titleRu: "ok",
    titleEn: "ok",
  }
  const canonical: CanonicalProduct = {
    slug: "x",
    name: "ok",
    nameUa: "Сидіння",
    nameRu: "ok",
    images: imgs,
    variantImages: {},
  }
  const { changes } = planProductMediaRepair(existing, canonical)
  assert.deepEqual(
    changes.map((c) => c.field),
    ["titleUa"],
    "only the corrupted titleUa should change",
  )
  ok("corrupted title repaired, clean fields untouched")
}

console.log(`\nAll ${passed} repair-planner tests passed.`)
