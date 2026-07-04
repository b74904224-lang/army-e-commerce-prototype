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

/* ------------------------------ Page status ------------------------------ */
// CMS Phase 4 lifecycle. Existing rows default to PUBLISHED (safe).
export type PageStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED"

export function toPageStatus(value: unknown): PageStatus {
  return value === "DRAFT" || value === "ARCHIVED" ? value : "PUBLISHED"
}

/* ------------------------------ Page blocks ------------------------------ */
// CMS Phase 4 block builder. `blocks` is an ordered array of typed, localized
// content blocks stored on SitePage.blocks (Json). Rendering is always SAFE:
// the storefront only ever renders known fields as plain text / attributes —
// never raw HTML — so there is no script-injection surface. This type is
// mirrored on the frontend in lib/page-blocks.ts (keep the two in sync).

export type BlockType =
  | "heading"
  | "text"
  | "image"
  | "button"
  | "faq"
  | "benefits"
  | "productGrid"

export interface BaseBlock {
  id: string
  type: BlockType
  enabled: boolean
}

export interface HeadingBlock extends BaseBlock {
  type: "heading"
  textUa: string
  textRu: string
  textEn: string
  level: "h1" | "h2" | "h3"
  align: "left" | "center"
}

export interface TextBlock extends BaseBlock {
  type: "text"
  textUa: string
  textRu: string
  textEn: string
  align: "left" | "center"
}

export interface ImageBlock extends BaseBlock {
  type: "image"
  imageUrl: string
  altUa: string
  altRu: string
  altEn: string
  captionUa: string
  captionRu: string
  captionEn: string
}

export interface ButtonBlock extends BaseBlock {
  type: "button"
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  style: "primary" | "secondary"
}

export interface FaqBlock extends BaseBlock {
  type: "faq"
  questionUa: string
  questionRu: string
  questionEn: string
  answerUa: string
  answerRu: string
  answerEn: string
}

export interface BenefitItem {
  titleUa: string
  titleRu: string
  titleEn: string
  textUa: string
  textRu: string
  textEn: string
  icon: string
}

export interface BenefitsBlock extends BaseBlock {
  type: "benefits"
  titleUa: string
  titleRu: string
  titleEn: string
  items: BenefitItem[]
}

export interface ProductGridBlock extends BaseBlock {
  type: "productGrid"
  titleUa: string
  titleRu: string
  titleEn: string
  productSlugs: string[]
  categorySlug: string
  limit: number | null
}

export type PageBlock =
  | HeadingBlock
  | TextBlock
  | ImageBlock
  | ButtonBlock
  | FaqBlock
  | BenefitsBlock
  | ProductGridBlock

const MAX_BLOCKS = 100
const MAX_ITEMS = 50
const MAX_SLUGS = 60

function str(v: unknown, max = 5000): string {
  return typeof v === "string" ? v.slice(0, max) : ""
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback
}

/**
 * Coerces arbitrary JSON into a safe, well-typed PageBlock array. Unknown block
 * types and malformed entries are dropped so bad data can never crash rendering
 * and no unexpected fields survive to the storefront. Returns null when there
 * are no valid blocks (so callers can fall back to the plain-text content).
 */
export function sanitizeBlocks(input: unknown): PageBlock[] | null {
  if (!Array.isArray(input)) return null
  const out: PageBlock[] = []
  for (const raw of input.slice(0, MAX_BLOCKS)) {
    if (!raw || typeof raw !== "object") continue
    const r = raw as Record<string, unknown>
    const id = str(r.id, 60) || `blk_${out.length}_${Math.random().toString(36).slice(2, 8)}`
    const enabled = r.enabled !== false
    switch (r.type) {
      case "heading":
        out.push({
          id, type: "heading", enabled,
          textUa: str(r.textUa, 500), textRu: str(r.textRu, 500), textEn: str(r.textEn, 500),
          level: oneOf(r.level, ["h1", "h2", "h3"] as const, "h2"),
          align: oneOf(r.align, ["left", "center"] as const, "left"),
        })
        break
      case "text":
        out.push({
          id, type: "text", enabled,
          textUa: str(r.textUa, 20000), textRu: str(r.textRu, 20000), textEn: str(r.textEn, 20000),
          align: oneOf(r.align, ["left", "center"] as const, "left"),
        })
        break
      case "image":
        out.push({
          id, type: "image", enabled,
          imageUrl: str(r.imageUrl, 1000),
          altUa: str(r.altUa, 300), altRu: str(r.altRu, 300), altEn: str(r.altEn, 300),
          captionUa: str(r.captionUa, 500), captionRu: str(r.captionRu, 500), captionEn: str(r.captionEn, 500),
        })
        break
      case "button":
        out.push({
          id, type: "button", enabled,
          labelUa: str(r.labelUa, 200), labelRu: str(r.labelRu, 200), labelEn: str(r.labelEn, 200),
          url: str(r.url, 1000),
          style: oneOf(r.style, ["primary", "secondary"] as const, "primary"),
        })
        break
      case "faq":
        out.push({
          id, type: "faq", enabled,
          questionUa: str(r.questionUa, 500), questionRu: str(r.questionRu, 500), questionEn: str(r.questionEn, 500),
          answerUa: str(r.answerUa, 5000), answerRu: str(r.answerRu, 5000), answerEn: str(r.answerEn, 5000),
        })
        break
      case "benefits": {
        const itemsRaw = Array.isArray(r.items) ? r.items.slice(0, MAX_ITEMS) : []
        const items: BenefitItem[] = itemsRaw
          .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === "object")
          .map((it) => ({
            titleUa: str(it.titleUa, 300), titleRu: str(it.titleRu, 300), titleEn: str(it.titleEn, 300),
            textUa: str(it.textUa, 2000), textRu: str(it.textRu, 2000), textEn: str(it.textEn, 2000),
            icon: str(it.icon, 60),
          }))
        out.push({
          id, type: "benefits", enabled,
          titleUa: str(r.titleUa, 300), titleRu: str(r.titleRu, 300), titleEn: str(r.titleEn, 300),
          items,
        })
        break
      }
      case "productGrid": {
        const slugs = Array.isArray(r.productSlugs)
          ? r.productSlugs.filter((s): s is string => typeof s === "string").map((s) => s.slice(0, 120)).slice(0, MAX_SLUGS)
          : []
        const limitRaw = r.limit
        const limit =
          typeof limitRaw === "number" && Number.isFinite(limitRaw) && limitRaw > 0
            ? Math.min(Math.floor(limitRaw), 60)
            : null
        out.push({
          id, type: "productGrid", enabled,
          titleUa: str(r.titleUa, 300), titleRu: str(r.titleRu, 300), titleEn: str(r.titleEn, 300),
          productSlugs: slugs,
          categorySlug: str(r.categorySlug, 120),
          limit,
        })
        break
      }
      default:
        // Unknown/unsupported block type — drop it.
        break
    }
  }
  return out.length > 0 ? out : null
}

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
  blocks: PageBlock[] | null
  status: PageStatus
  publishedAt: string | null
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
  blocks: unknown
  status: string | null
  publishedAt: Date | null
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
    blocks: null,
    status: "PUBLISHED",
    publishedAt: null,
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
    blocks: sanitizeBlocks(row.blocks),
    status: toPageStatus(row.status),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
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
  // A row is publicly visible only when it is active AND published. Draft or
  // archived rows are hidden from visitors (but system pages still fall back to
  // their bundled static shell so those routes never 404).
  if (row && row.isActive && toPageStatus(row.status) === "PUBLISHED") {
    return rowToContent(row)
  }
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
          // Only PUBLISHED pages appear in navigation. Rows created before this
          // column existed default to "PUBLISHED", so nothing disappears.
          status: "PUBLISHED",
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
