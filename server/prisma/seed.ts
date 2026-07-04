// Prisma seed — imports the existing file catalog into the Product table.
//
// Run with:  pnpm prisma:seed   (requires DATABASE_URL + applied migrations)
//
// Safety:
//   * Idempotent: upsert keyed by slug, so re-running never creates duplicates.
//   * Preserves the original product `id` so server-side order pricing (which
//     matches items against the file catalog by id) keeps working after seed.
//   * Never deletes anything — the file catalog stays as the durable fallback.
//   * Optionally bootstraps ONE admin account from ADMIN_EMAIL / ADMIN_PASSWORD
//     env vars (skipped when they are not provided). No secrets are committed.

import "dotenv/config"
import bcrypt from "bcryptjs"
import { PrismaClient, PriceMode, Role } from "@prisma/client"
import { products } from "../src/data/products.js"

const prisma = new PrismaClient()

async function seedProducts() {
  let created = 0
  let updated = 0

  for (let i = 0; i < products.length; i++) {
    const p = products[i]
    const hasFixedPrice = typeof p.price === "number" && p.price > 0
    const priceMode = hasFixedPrice ? PriceMode.FIXED : PriceMode.REQUEST

    const data = {
      titleUa: p.nameUa,
      titleRu: p.nameRu,
      titleEn: p.name,
      descriptionUa: p.descriptionUa ?? "",
      descriptionRu: p.descriptionRu ?? "",
      descriptionEn: p.description ?? "",
      category: p.category,
      subcategory: null as string | null,
      price: hasFixedPrice ? p.price : null,
      priceMode,
      currency: "UAH",
      mainImage: p.images?.[0] ?? null,
      images: p.images ?? [],
      variantOptions: p.variants ?? [],
      variantImages: {},
      specs: {
        en: p.specifications ?? {},
        ua: p.specificationsUa ?? {},
        ru: p.specificationsRu ?? {},
      },
      isActive: p.inStock !== false,
      sortOrder: i,
    }

    const existing = await prisma.product.findUnique({ where: { slug: p.slug } })
    await prisma.product.upsert({
      where: { slug: p.slug },
      // Keep the original id on first insert so pricing/order matching is stable.
      create: { id: p.id, slug: p.slug, ...data },
      update: data,
    })
    if (existing) updated++
    else created++
  }

  console.log(`[seed] Products: ${created} created, ${updated} updated (total ${products.length}).`)
}

// Explicit English label + preview image for the known catalog sections.
// (The file catalog stores UA/RU labels on each product but the English name
// and category image only live in the frontend catalog, so we mirror them here.)
const CATEGORY_META: Record<string, { titleEn: string; image: string }> = {
  "roll-mats": {
    titleEn: "Roll Mats Army",
    image: "/images/products-real/army-l1-standard/preview-00114.webp",
  },
  "folding-mats": {
    titleEn: "Folding Mats & Mattresses Army",
    image: "/images/products-real/folding-mat-cover/main-real.webp",
  },
  "field-seats": {
    titleEn: "Field Seats Army",
    image: "/images/products-real/field-seat-2x-folding/gallery-2.webp",
  },
  "sleeping-bags": {
    titleEn: "Army sleeping bags",
    image: "/images/products-real/sleeping-bags/green/main.webp",
  },
}

/** Title-cases a slug as a last-resort English label (e.g. "roll-mats" -> "Roll Mats"). */
function slugToTitle(slug: string): string {
  return slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
}

async function seedCategories() {
  // Collect distinct category slugs from the file catalog, preserving the order
  // in which they first appear and capturing their localized labels.
  const seen = new Map<string, { titleUa: string; titleRu: string }>()
  for (const p of products) {
    if (p.category && !seen.has(p.category)) {
      seen.set(p.category, { titleUa: p.categoryUa, titleRu: p.categoryRu })
    }
  }

  let created = 0
  let kept = 0
  let sortOrder = 0
  for (const [slug, labels] of seen) {
    const meta = CATEGORY_META[slug]
    const data = {
      titleUa: labels.titleUa || slugToTitle(slug),
      titleRu: labels.titleRu || slugToTitle(slug),
      titleEn: meta?.titleEn || slugToTitle(slug),
      image: meta?.image ?? null,
      isActive: true,
      sortOrder: sortOrder++,
    }
    const existing = await prisma.category.findUnique({ where: { slug } })
    await prisma.category.upsert({
      where: { slug },
      create: { slug, ...data },
      // IMPORTANT: never overwrite admin edits on re-run — only fill in on create.
      update: {},
    })
    if (existing) kept++
    else created++
  }
  console.log(`[seed] Categories: ${created} created, ${kept} preserved (total ${seen.size}).`)
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    console.log("[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping admin bootstrap.")
    return
  }
  const passwordHash = await bcrypt.hash(password, 12)
  const name = process.env.ADMIN_NAME?.trim() || "Administrator"
  await prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, name, role: Role.ADMIN },
    // Promote to ADMIN and refresh the password hash on re-run.
    update: { role: Role.ADMIN, passwordHash, name },
  })
  console.log(`[seed] Admin account ready for ${email}.`)
}

async function main() {
  await seedProducts()
  await seedCategories()
  await seedAdmin()
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (err) => {
    console.error("[seed] Failed:", err)
    await prisma.$disconnect()
    process.exit(1)
  })
