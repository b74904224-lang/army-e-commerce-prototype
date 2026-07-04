// Site page (CMS) repository with a DATABASE-or-FALLBACK pattern.
//
// The storefront ships bundled static copy for a fixed set of "system" pages
// (About, Contacts, Delivery, Returns, Privacy). When the DB is configured and
// a row exists, that content wins; otherwise the bundled fallback is served so
// the public site never breaks.
//
// CMS Phase 1 additionally lets managers create brand-new pages (e.g.
// /wholesale, /faq) that live ONLY in the database. Those pages are served at
// root-level URLs by the storefront's dynamic [slug] route, and can be surfaced
// in the header / footer navigation.

import { withDb } from "../lib/db.js"

export type PageType = "DEFAULT" | "LANDING" | "INFO"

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
  showInHeader: boolean
  showInFooter: boolean
  showInMobileMenu: boolean
  showInQuickLinks: boolean
  headerGroup: string | null
  footerGroup: string | null
  navLabelUa: string | null
  navLabelRu: string | null
  navLabelEn: string | null
  sortOrder: number
  coverImage: string | null
  pageType: PageType
  /** True for the built-in system pages that always have a static fallback. */
  isSystem: boolean
}

interface PageRow {
  id: string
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
  showInHeader: boolean
  showInFooter: boolean
  showInMobileMenu: boolean
  showInQuickLinks: boolean
  headerGroup: string | null
  footerGroup: string | null
  navLabelUa: string | null
  navLabelRu: string | null
  navLabelEn: string | null
  sortOrder: number
  coverImage: string | null
  pageType: string
}

// The canonical set of built-in system pages. Titles here are used to seed rows
// and as admin labels; the actual public copy still lives in the page
// components as their own fallback, so an empty body simply means "use the
// built-in text". These slugs are ALSO reserved routes (see RESERVED_SLUGS).
export const PAGE_DEFINITIONS: { slug: string; titleUa: string; titleRu: string; titleEn: string }[] = [
  { slug: "about", titleUa: "Про бренд", titleRu: "О бренде", titleEn: "About" },
  { slug: "contacts", titleUa: "Контакти", titleRu: "Контакты", titleEn: "Contacts" },
  { slug: "delivery-payment", titleUa: "Доставка і оплата", titleRu: "Доставка и оплата", titleEn: "Delivery & Payment" },
  { slug: "returns", titleUa: "Повернення", titleRu: "Возврат", titleEn: "Returns" },
  { slug: "privacy-policy", titleUa: "Політика конфіденційності", titleRu: "Политика конфиденциальности", titleEn: "Privacy Policy" },
]

const SYSTEM_SLUGS = new Set(PAGE_DEFINITIONS.map((p) => p.slug))

// Reserved top-level routes that CMS pages must never override. The storefront
// serves these as real Next.js routes; a manager-created page may not use any
// of these slugs. The built-in system pages (about, contacts, ...) are managed
// through their dedicated editor and are intentionally part of this list.
export const RESERVED_SLUGS: readonly string[] = [
  "", // root "/"
  "catalog",
  "product",
  "cart",
  "checkout",
  "admin",
  "login",
  "register",
  "account",
  "blog",
  "about",
  "contacts",
  "delivery-payment",
  "returns",
  "privacy-policy",
  "new-arrivals",
  "api",
  "nav", // internal /api/pages/nav helper — keep it un-shadowable
  "sitemap.xml",
  "robots.txt",
]

const RESERVED_SET = new Set(RESERVED_SLUGS)

/** Lowercases + trims a candidate slug into a URL-safe form (no validation). */
export function normalizeSlug(input: string): string {
  return String(input ?? "")
    .trim()
    .toLowerCase()
}

/** True when a slug collides with a reserved system route. */
export function isReservedSlug(slug: string): boolean {
  return RESERVED_SET.has(normalizeSlug(slug))
}

function toPageType(value: string | null | undefined): PageType {
  return value === "LANDING" || value === "INFO" ? value : "DEFAULT"
}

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
    showInHeader: false,
    showInFooter: false,
    showInMobileMenu: false,
    showInQuickLinks: false,
    headerGroup: null,
    footerGroup: null,
    navLabelUa: null,
    navLabelRu: null,
    navLabelEn: null,
    sortOrder: 0,
    coverImage: null,
    pageType: "DEFAULT",
    isSystem: true,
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
    showInHeader: row.showInHeader,
    showInFooter: row.showInFooter,
    showInMobileMenu: row.showInMobileMenu,
    showInQuickLinks: row.showInQuickLinks,
    headerGroup: row.headerGroup,
    footerGroup: row.footerGroup,
    navLabelUa: row.navLabelUa,
    navLabelRu: row.navLabelRu,
    navLabelEn: row.navLabelEn,
    sortOrder: row.sortOrder,
    coverImage: row.coverImage,
    pageType: toPageType(row.pageType),
    isSystem: SYSTEM_SLUGS.has(row.slug),
  }
}

/**
 * Public page content by slug.
 *  - System pages: DB row when present & active, else a bundled shell so the
 *    storefront's own static copy renders (never null for a known system slug).
 *  - Manager-created pages: the DB row only, and only when active. Missing or
 *    inactive => null (the storefront must return 404).
 */
export async function getPublicPage(slug: string): Promise<SitePageContent | null> {
  const normalized = normalizeSlug(slug)
  const def = PAGE_DEFINITIONS.find((p) => p.slug === normalized)
  const row = await withDb<PageRow | null>(
    async (db) => (await db.sitePage.findUnique({ where: { slug: normalized } })) as unknown as PageRow | null,
    null,
    "pages.get",
  )
  if (row && row.isActive) return rowToContent(row)
  return def ? emptyPage(def) : null
}

/**
 * Admin listing: every built-in system page (merged with its DB row when
 * present) PLUS every manager-created page stored in the DB. Sorted by
 * sortOrder, then Ukrainian title.
 */
export async function getAdminPages(): Promise<SitePageContent[]> {
  const rows = await withDb<PageRow[] | null>(
    async (db) => (await db.sitePage.findMany()) as unknown as PageRow[],
    null,
    "pages.list",
  )
  const bySlug = new Map<string, PageRow>()
  for (const r of rows ?? []) bySlug.set(r.slug, r)

  const system = PAGE_DEFINITIONS.map((def) => {
    const row = bySlug.get(def.slug)
    return row ? rowToContent(row) : emptyPage(def)
  })
  // Custom pages = DB rows whose slug is not a built-in system page.
  const custom = (rows ?? []).filter((r) => !SYSTEM_SLUGS.has(r.slug)).map(rowToContent)

  return [...system, ...custom].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.titleUa.localeCompare(b.titleUa),
  )
}

export interface NavPage {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  navLabelUa: string | null
  navLabelRu: string | null
  navLabelEn: string | null
  showInHeader: boolean
  showInFooter: boolean
  showInMobileMenu: boolean
  showInQuickLinks: boolean
  headerGroup: string | null
  footerGroup: string | null
  sortOrder: number
}

/**
 * Public navigation pages: active DB rows flagged for ANY navigation surface
 * (header, footer, mobile menu, or quick links), in display order. Each surface
 * filters this list by its own flag on the client. Returns [] when the DB is
 * unavailable so the storefront's static navigation keeps working.
 */
export async function getNavPages(): Promise<NavPage[]> {
  const rows = await withDb<PageRow[] | null>(
    async (db) =>
      (await db.sitePage.findMany({
        where: {
          isActive: true,
          OR: [
            { showInHeader: true },
            { showInFooter: true },
            { showInMobileMenu: true },
            { showInQuickLinks: true },
          ],
        },
      })) as unknown as PageRow[],
    null,
    "pages.nav",
  )
  return (rows ?? [])
    .map((r) => ({
      slug: r.slug,
      titleUa: r.titleUa,
      titleRu: r.titleRu,
      titleEn: r.titleEn,
      navLabelUa: r.navLabelUa,
      navLabelRu: r.navLabelRu,
      navLabelEn: r.navLabelEn,
      showInHeader: r.showInHeader,
      showInFooter: r.showInFooter,
      showInMobileMenu: r.showInMobileMenu,
      showInQuickLinks: r.showInQuickLinks,
      headerGroup: r.headerGroup,
      footerGroup: r.footerGroup,
      sortOrder: r.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.titleUa.localeCompare(b.titleUa))
}
