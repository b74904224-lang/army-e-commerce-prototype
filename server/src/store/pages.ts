// Site page (CMS) repository with a DATABASE-or-FALLBACK pattern.
//
// The storefront ships bundled static copy for each editable page. When the DB
// is configured and a row exists, that content wins; otherwise the bundled
// fallback is served so the public site never breaks.

import { withDb } from "../lib/db.js"

export interface SitePageContent {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  metaTitleUa: string | null
  metaTitleRu: string | null
  metaTitleEn: string | null
  metaDescriptionUa: string | null
  metaDescriptionRu: string | null
  metaDescriptionEn: string | null
  isActive: boolean
}

interface PageRow extends SitePageContent {
  id: string
}

// The canonical set of editable pages. Titles here are used to seed rows and as
// admin labels; the actual public copy still lives in the page components as
// their own fallback, so an empty body simply means "use the built-in text".
export const PAGE_DEFINITIONS: { slug: string; titleUa: string; titleRu: string; titleEn: string }[] = [
  { slug: "about", titleUa: "Про бренд", titleRu: "О бренде", titleEn: "About" },
  { slug: "contacts", titleUa: "Контакти", titleRu: "Контакты", titleEn: "Contacts" },
  { slug: "delivery-payment", titleUa: "Доставка і оплата", titleRu: "Доставка и оплата", titleEn: "Delivery & Payment" },
  { slug: "returns", titleUa: "Повернення", titleRu: "Возврат", titleEn: "Returns" },
  { slug: "privacy-policy", titleUa: "Політика конфіденційності", titleRu: "Политика конфиденциальности", titleEn: "Privacy Policy" },
]

function emptyPage(def: { slug: string; titleUa: string; titleRu: string; titleEn: string }): SitePageContent {
  return {
    slug: def.slug,
    titleUa: def.titleUa,
    titleRu: def.titleRu,
    titleEn: def.titleEn,
    contentUa: "",
    contentRu: "",
    contentEn: "",
    metaTitleUa: null,
    metaTitleRu: null,
    metaTitleEn: null,
    metaDescriptionUa: null,
    metaDescriptionRu: null,
    metaDescriptionEn: null,
    isActive: true,
  }
}

function rowToContent(row: PageRow): SitePageContent {
  return {
    slug: row.slug,
    titleUa: row.titleUa,
    titleRu: row.titleRu,
    titleEn: row.titleEn,
    contentUa: row.contentUa,
    contentRu: row.contentRu,
    contentEn: row.contentEn,
    metaTitleUa: row.metaTitleUa,
    metaTitleRu: row.metaTitleRu,
    metaTitleEn: row.metaTitleEn,
    metaDescriptionUa: row.metaDescriptionUa,
    metaDescriptionRu: row.metaDescriptionRu,
    metaDescriptionEn: row.metaDescriptionEn,
    isActive: row.isActive,
  }
}

/** Public page content by slug: DB row if present & active, else bundled fallback. */
export async function getPublicPage(slug: string): Promise<SitePageContent | null> {
  const def = PAGE_DEFINITIONS.find((p) => p.slug === slug)
  const row = await withDb<PageRow | null>(
    async (db) => (await db.sitePage.findUnique({ where: { slug } })) as unknown as PageRow | null,
    null,
    "pages.get",
  )
  if (row && row.isActive) return rowToContent(row)
  return def ? emptyPage(def) : null
}

/**
 * Admin listing: the full canonical page set, each merged with its DB row when
 * present. Guarantees every known page is manageable even before first save.
 */
export async function getAdminPages(): Promise<SitePageContent[]> {
  const rows = await withDb<PageRow[] | null>(
    async (db) => (await db.sitePage.findMany()) as unknown as PageRow[],
    null,
    "pages.list",
  )
  const bySlug = new Map<string, PageRow>()
  for (const r of rows ?? []) bySlug.set(r.slug, r)
  return PAGE_DEFINITIONS.map((def) => {
    const row = bySlug.get(def.slug)
    return row ? rowToContent(row) : emptyPage(def)
  })
}
