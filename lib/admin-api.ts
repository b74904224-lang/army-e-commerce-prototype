// Admin API client — talks to the protected /api/admin/* endpoints on the
// external backend. Kept SEPARATE from the customer api-client:
//   * its own token key (army_admin_token), so admin and customer sessions
//     never collide;
//   * every request carries the admin bearer token.
//
// When NEXT_PUBLIC_API_URL is not configured, the admin area shows an
// "Admin access is not configured yet" state instead of calling anything.

import { API_BASE_URL, isApiConfigured, ApiError } from "./api-client"
import type { PageBlock } from "./page-blocks"

export { isApiConfigured }

const ADMIN_TOKEN_KEY = "army_admin_token"

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAdminToken(token: string): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token)
  } catch {
    /* ignore */
  }
}

export function clearAdminToken(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

interface AdminRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown
  /** Attach the admin bearer token. Defaults to true. */
  auth?: boolean
}

export async function adminRequest<T>(path: string, options: AdminRequestOptions = {}): Promise<T> {
  if (!isApiConfigured) {
    throw new ApiError("NEXT_PUBLIC_API_URL is not configured", 0)
  }
  const { body, auth = true, headers, ...rest } = options
  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(headers as Record<string, string>),
  }
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json"
  if (auth) {
    const token = getAdminToken()
    if (token) finalHeaders["Authorization"] = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Network request failed", 0)
  }

  const isJson = response.headers.get("content-type")?.includes("application/json")
  const payload = isJson ? await response.json().catch(() => null) : null
  if (!response.ok) {
    const message = (payload && (payload.message || payload.error)) || `Request failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return payload as T
}

/* ------------------------------- Types ------------------------------- */

// CMS Phase 5: admin-capable roles + the permission areas each one unlocks.
export type AdminRole = "ADMIN" | "MANAGER" | "CONTENT_EDITOR" | "ORDERS_MANAGER"
export type AdminPermission =
  | "products"
  | "categories"
  | "pages"
  | "homepage"
  | "media"
  | "navigation"
  | "settings"
  | "orders"
  | "users"
  | "audit"
  | "backups"

export interface AdminProfile {
  email: string
  name: string | null
  role: string
  // Present on Phase 5 backends; older responses omit it (treated as full access
  // for ADMIN by the frontend fallback).
  permissions?: AdminPermission[]
}

export interface AdminProduct {
  id: string
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  category: string
  subcategory: string | null
  price: number | null
  priceMode: "REQUEST" | "FIXED"
  currency: string
  mainImage: string | null
  isActive: boolean
  sortOrder: number
  isNew: boolean
  newSortOrder: number
  createdAt: string
}

// Full product record returned by GET /api/admin/products/:id, with every
// editable field including the JSON columns.
export interface AdminProductDetail extends AdminProduct {
  descriptionUa: string
  descriptionRu: string
  descriptionEn: string
  images: unknown
  variantOptions: unknown
  variantImages: unknown
  /** Per-variant prices { combination?, option? } keyed by stable ids. */
  variantPrices: unknown
  specs: unknown
  metaTitleUa: string | null
  metaTitleRu: string | null
  metaTitleEn: string | null
  metaDescriptionUa: string | null
  metaDescriptionRu: string | null
  metaDescriptionEn: string | null
  updatedAt: string
}

// SEO fields shared by product / category / page editors.
export interface SeoFields {
  metaTitleUa?: string | null
  metaTitleRu?: string | null
  metaTitleEn?: string | null
  metaDescriptionUa?: string | null
  metaDescriptionRu?: string | null
  metaDescriptionEn?: string | null
}

// Payload accepted by create (POST) and update (PATCH). All optional on PATCH.
export interface AdminProductInput {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  descriptionUa?: string
  descriptionRu?: string
  descriptionEn?: string
  category: string
  subcategory?: string | null
  price?: number | null
  priceMode?: "REQUEST" | "FIXED"
  currency?: string
  mainImage?: string | null
  images?: unknown
  variantOptions?: unknown
  variantImages?: unknown
  /** Per-variant prices { combination?, option? } keyed by stable ids. */
  variantPrices?: unknown
  specs?: unknown
  isActive?: boolean
  sortOrder?: number
  isNew?: boolean
  newSortOrder?: number
  metaTitleUa?: string | null
  metaTitleRu?: string | null
  metaTitleEn?: string | null
  metaDescriptionUa?: string | null
  metaDescriptionRu?: string | null
  metaDescriptionEn?: string | null
}

export interface AdminSelectedVariant {
  groupLabelUa?: string
  groupLabelRu?: string
  groupLabelEn?: string
  optionLabelUa?: string
  optionLabelRu?: string
  optionLabelEn?: string
}

export interface AdminOrderItem {
  id: string
  productSlug: string
  productTitle: string
  quantity: number
  priceMode: "REQUEST" | "FIXED"
  price: number | null
  selectedVariants?: AdminSelectedVariant[]
  image?: string | null
}

export interface AdminOrder {
  id: string
  orderNumber: string
  customerName: string
  customerPhone: string
  customerEmail: string | null
  deliveryMethod?: string | null
  deliveryCity?: string | null
  deliveryAddress?: string | null
  comment?: string | null
  adminComment?: string | null
  status: "NEW" | "PROCESSING" | "COMPLETED" | "CANCELLED"
  totalMode: "REQUEST" | "FIXED"
  totalAmount: number | null
  createdAt: string
  items: AdminOrderItem[]
}

export interface AdminUser {
  id: string
  email: string
  name: string | null
  phone: string | null
  role: "USER" | "ADMIN" | "MANAGER" | "CONTENT_EDITOR" | "ORDERS_MANAGER"
  createdAt: string
  orderCount?: number
}

export interface AdminCategory {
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
  metaTitleUa: string | null
  metaTitleRu: string | null
  metaTitleEn: string | null
  metaDescriptionUa: string | null
  metaDescriptionRu: string | null
  metaDescriptionEn: string | null
  createdAt: string
  updatedAt: string
  /** Number of products (active or not) currently using this category slug. */
  productCount: number
}

export interface AdminCategoryInput {
  slug: string
  titleUa: string
  titleRu: string
  titleEn: string
  descriptionUa?: string
  descriptionRu?: string
  descriptionEn?: string
  image?: string | null
  isActive?: boolean
  sortOrder?: number
  metaTitleUa?: string | null
  metaTitleRu?: string | null
  metaTitleEn?: string | null
  metaDescriptionUa?: string | null
  metaDescriptionRu?: string | null
  metaDescriptionEn?: string | null
}

export interface AdminSitePage {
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
  pageType: "DEFAULT" | "LANDING" | "INFO"
  // CMS Phase 4: block builder + draft/publish lifecycle.
  blocks: PageBlock[] | null
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
  publishedAt: string | null
  /** True for built-in system pages (about, contacts, ...) — cannot be deleted. */
  isSystem: boolean
}

export type AdminSitePageInput = Partial<Omit<AdminSitePage, "slug" | "isSystem" | "publishedAt">>

export interface AdminSiteSettings {
  phone: string
  email: string
  addressUa: string
  addressRu: string
  addressEn: string
  workingHoursUa: string
  workingHoursRu: string
  workingHoursEn: string
  instagramUrl: string
  facebookUrl: string
  telegramUrl: string
  tiktokUrl: string
  logoUrl: string
  faviconUrl: string
}

/* ------------------------------ Homepage ----------------------------- */

export type HomepageSectionType = "HERO" | "NEW_ARRIVALS" | "BENEFIT" | "BLOCK" | "FEATURED_CATEGORY"

export interface AdminHomepageSection {
  id: string
  type: HomepageSectionType
  key: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  image: string | null
  buttonTextUa: string
  buttonTextRu: string
  buttonTextEn: string
  buttonUrl: string | null
  data: Record<string, unknown>
  isActive: boolean
  sortOrder: number
}

export interface AdminHomepage {
  hero: AdminHomepageSection | null
  newArrivals: AdminHomepageSection | null
  benefits: AdminHomepageSection[]
  blocks: AdminHomepageSection[]
  featuredCategories: AdminHomepageSection[]
}

// Editable fields on a section (all optional — PATCH/upsert semantics).
export interface HomepageSectionInput {
  titleUa?: string
  titleRu?: string
  titleEn?: string
  contentUa?: string
  contentRu?: string
  contentEn?: string
  image?: string | null
  buttonTextUa?: string
  buttonTextRu?: string
  buttonTextEn?: string
  buttonUrl?: string | null
  data?: Record<string, unknown>
  isActive?: boolean
  sortOrder?: number
}

/* ------------------------------ Calls -------------------------------- */

export async function adminLogin(email: string, password: string): Promise<AdminProfile> {
  const data = await adminRequest<{ token: string; admin: AdminProfile }>("/api/admin/login", {
    method: "POST",
    auth: false,
    body: { email, password },
  })
  if (data?.token) setAdminToken(data.token)
  return data.admin
}

export async function adminFetchMe(): Promise<AdminProfile> {
  const data = await adminRequest<{ admin: AdminProfile }>("/api/admin/me", { method: "GET" })
  return data.admin
}

export function adminLogout(): void {
  clearAdminToken()
}

export const adminFetcher = <T>(path: string) => adminRequest<T>(path, { method: "GET" })

export async function adminUpdateOrderStatus(
  id: string,
  body: { status?: AdminOrder["status"]; adminComment?: string | null },
) {
  return adminRequest(`/api/admin/orders/${id}/status`, { method: "PATCH", body })
}

/* --------------------------- User roles ------------------------------ */

export async function adminUpdateUserRole(id: string, role: AdminUser["role"]): Promise<AdminUser> {
  const data = await adminRequest<{ user: AdminUser }>(`/api/admin/users/${id}/role`, {
    method: "PATCH",
    body: { role },
  })
  return data.user
}

/* --------------------------- Product CRUD ---------------------------- */

export async function adminGetProduct(id: string): Promise<AdminProductDetail> {
  const data = await adminRequest<{ product: AdminProductDetail }>(`/api/admin/products/${id}`, { method: "GET" })
  return data.product
}

export async function adminCreateProduct(input: AdminProductInput): Promise<AdminProductDetail> {
  const data = await adminRequest<{ product: AdminProductDetail }>("/api/admin/products", {
    method: "POST",
    body: input,
  })
  return data.product
}

export async function adminUpdateProduct(
  id: string,
  input: Partial<AdminProductInput>,
): Promise<AdminProductDetail> {
  const data = await adminRequest<{ product: AdminProductDetail }>(`/api/admin/products/${id}`, {
    method: "PATCH",
    body: input,
  })
  return data.product
}

/**
 * Deletes a product. Soft by default (sets isActive=false); pass { hard: true }
 * to permanently remove the row.
 */
export async function adminDeleteProduct(id: string, opts: { hard?: boolean } = {}): Promise<void> {
  const query = opts.hard ? "?hard=true" : ""
  await adminRequest(`/api/admin/products/${id}${query}`, { method: "DELETE" })
}

/* --------------------------- Category CRUD --------------------------- */

export async function adminCreateCategory(input: AdminCategoryInput): Promise<AdminCategory> {
  const data = await adminRequest<{ category: AdminCategory }>("/api/admin/categories", {
    method: "POST",
    body: input,
  })
  return data.category
}

export async function adminUpdateCategory(
  id: string,
  input: Partial<AdminCategoryInput>,
): Promise<AdminCategory> {
  const data = await adminRequest<{ category: AdminCategory }>(`/api/admin/categories/${id}`, {
    method: "PATCH",
    body: input,
  })
  return data.category
}

/**
 * Deletes a category permanently. If products still reference it, the backend
 * returns 409 unless `reassignTo` (another category slug) is supplied, in which
 * case those products are migrated first. To merely hide a category, PATCH
 * { isActive: false } instead.
 */
export async function adminDeleteCategory(id: string, opts: { reassignTo?: string } = {}): Promise<void> {
  const query = opts.reassignTo ? `?reassignTo=${encodeURIComponent(opts.reassignTo)}` : ""
  await adminRequest(`/api/admin/categories/${id}${query}`, { method: "DELETE" })
}

/** Moves every product from one category slug to another. Returns count moved. */
export async function adminBulkMoveCategory(from: string, to: string): Promise<number> {
  const data = await adminRequest<{ moved: number }>("/api/admin/categories/bulk-move", {
    method: "POST",
    body: { from, to },
  })
  return data.moved
}

/** Moves the SELECTED products (by id) to a category slug. Returns count moved. */
export async function adminBulkMoveSelected(ids: string[], to: string): Promise<number> {
  const data = await adminRequest<{ moved: number }>("/api/admin/products/bulk-move-category", {
    method: "POST",
    body: { ids, to },
  })
  return data.moved
}

/* --------------------------- New arrivals ---------------------------- */

export async function adminGetNewArrivals(): Promise<AdminProduct[]> {
  const data = await adminRequest<{ products: AdminProduct[] }>("/api/admin/new-arrivals", { method: "GET" })
  return data.products
}

export async function adminAddNewArrival(productId: string): Promise<void> {
  await adminRequest(`/api/admin/new-arrivals/${productId}`, { method: "POST" })
}

export async function adminRemoveNewArrival(productId: string): Promise<void> {
  await adminRequest(`/api/admin/new-arrivals/${productId}`, { method: "DELETE" })
}

/** Persists the display order of new arrivals. `order` is an array of product ids. */
export async function adminReorderNewArrivals(order: string[]): Promise<void> {
  await adminRequest("/api/admin/new-arrivals/reorder", { method: "PATCH", body: { order } })
}

/** Adds/removes many products from new arrivals at once. */
export async function adminBulkNewArrivals(ids: string[], isNew: boolean): Promise<number> {
  const data = await adminRequest<{ count: number }>("/api/admin/products/bulk-new-arrivals", {
    method: "POST",
    body: { ids, isNew },
  })
  return data.count
}

/* ------------------------------ Pages -------------------------------- */

export async function adminGetPages(): Promise<AdminSitePage[]> {
  const data = await adminRequest<{ pages: AdminSitePage[] }>("/api/admin/pages", { method: "GET" })
  return data.pages
}

export async function adminGetPage(slug: string): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}`, { method: "GET" })
  return data.page
}

export async function adminUpdatePage(slug: string, input: AdminSitePageInput): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}`, {
    method: "PATCH",
    body: input,
  })
  return data.page
}

/** Creates a NEW manager page. The backend rejects reserved/duplicate slugs. */
export async function adminCreatePage(
  input: AdminSitePageInput & { slug: string },
): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>("/api/admin/pages", {
    method: "POST",
    body: input,
  })
  return data.page
}

/**
 * Duplicates an existing page. Fetches the source page and creates a new
 * manager page as an unpublished DRAFT copy with a unique slug, so managers can
 * clone a layout without touching the original or exposing it prematurely.
 * Navigation flags are cleared to avoid duplicate menu entries.
 */
export async function adminDuplicatePage(slug: string): Promise<AdminSitePage> {
  const source = await adminGetPage(slug)
  const baseSlug = `${source.slug}-copy`.replace(/[^a-z0-9-]/gi, "-").toLowerCase()
  const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`
  return adminCreatePage({
    slug: uniqueSlug,
    titleUa: source.titleUa ? `${source.titleUa} (копія)` : uniqueSlug,
    titleRu: source.titleRu ? `${source.titleRu} (копия)` : "",
    titleEn: source.titleEn ? `${source.titleEn} (copy)` : "",
    contentUa: source.contentUa,
    contentRu: source.contentRu,
    contentEn: source.contentEn,
    blocks: source.blocks,
    pageType: source.pageType,
    coverImage: source.coverImage,
    metaTitleUa: source.metaTitleUa,
    metaTitleRu: source.metaTitleRu,
    metaTitleEn: source.metaTitleEn,
    metaDescriptionUa: source.metaDescriptionUa,
    metaDescriptionRu: source.metaDescriptionRu,
    metaDescriptionEn: source.metaDescriptionEn,
    // A fresh copy starts hidden and out of navigation.
    status: "DRAFT",
    isActive: false,
    showInHeader: false,
    showInFooter: false,
    showInMobileMenu: false,
    showInQuickLinks: false,
    sortOrder: source.sortOrder,
  })
}

/**
 * Archives (soft-hides) a page by default; pass { hard: true } to permanently
 * remove a manager-created page. System pages can only be hidden.
 */
export async function adminDeletePage(slug: string, opts: { hard?: boolean } = {}): Promise<void> {
  const query = opts.hard ? "?hard=true" : ""
  await adminRequest(`/api/admin/pages/${slug}${query}`, { method: "DELETE" })
}

/** CMS Phase 4 lifecycle shortcuts. */
export async function adminPublishPage(slug: string): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}/publish`, { method: "POST" })
  return data.page
}

export async function adminUnpublishPage(slug: string): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}/unpublish`, { method: "POST" })
  return data.page
}

export async function adminArchivePage(slug: string): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}/archive`, { method: "POST" })
  return data.page
}

/* ----------------------------- Settings ------------------------------ */

export async function adminGetSettings(): Promise<AdminSiteSettings> {
  const data = await adminRequest<{ settings: AdminSiteSettings }>("/api/admin/settings", { method: "GET" })
  return data.settings
}

export async function adminUpdateSettings(patch: Partial<AdminSiteSettings>): Promise<AdminSiteSettings> {
  const data = await adminRequest<{ settings: AdminSiteSettings }>("/api/admin/settings", {
    method: "PATCH",
    body: patch,
  })
  return data.settings
}

/* ----------------------------- Homepage ------------------------------ */

export async function adminGetHomepage(): Promise<AdminHomepage> {
  const data = await adminRequest<{ homepage: AdminHomepage }>("/api/admin/homepage", { method: "GET" })
  return data.homepage
}

/** Upserts the singleton hero and/or new-arrivals blocks. */
export async function adminUpdateHomepage(patch: {
  hero?: HomepageSectionInput
  newArrivals?: HomepageSectionInput
}): Promise<AdminHomepage> {
  const data = await adminRequest<{ homepage: AdminHomepage }>("/api/admin/homepage", {
    method: "PATCH",
    body: patch,
  })
  return data.homepage
}

/** Creates a repeatable section. For FEATURED_CATEGORY, pass the slug as `key`. */
export async function adminCreateHomepageSection(
  input: HomepageSectionInput & { type: Exclude<HomepageSectionType, "HERO" | "NEW_ARRIVALS">; key?: string },
): Promise<AdminHomepageSection> {
  const data = await adminRequest<{ section: AdminHomepageSection }>("/api/admin/homepage/sections", {
    method: "POST",
    body: input,
  })
  return data.section
}

export async function adminUpdateHomepageSection(
  id: string,
  input: HomepageSectionInput,
): Promise<AdminHomepageSection> {
  const data = await adminRequest<{ section: AdminHomepageSection }>(`/api/admin/homepage/sections/${id}`, {
    method: "PATCH",
    body: input,
  })
  return data.section
}

/** Archives (soft-hides) a section by default; pass { hard: true } to remove it. */
export async function adminDeleteHomepageSection(id: string, opts: { hard?: boolean } = {}): Promise<void> {
  const query = opts.hard ? "?hard=true" : ""
  await adminRequest(`/api/admin/homepage/sections/${id}${query}`, { method: "DELETE" })
}

/* --------------------------- Image uploads --------------------------- */

export interface UploadedImage {
  /** Public URL to reference in mainImage / images / variantImages. */
  url: string
  /** Original filename (for display only). */
  name: string
}

/**
 * Uploads one or more product images to the ADMIN-only upload endpoint using
 * multipart/form-data. Returns the public URLs of the stored (WebP) files.
 *
 * `slug` groups the files into a per-product folder on the backend. The browser
 * sets the multipart boundary automatically, so no Content-Type is passed.
 */
export async function adminUploadProductImages(slug: string, files: File[]): Promise<UploadedImage[]> {
  if (!isApiConfigured) {
    throw new ApiError("NEXT_PUBLIC_API_URL is not configured", 0)
  }
  if (files.length === 0) return []

  const form = new FormData()
  form.append("slug", slug || "misc")
  for (const file of files) form.append("files", file)

  const token = getAdminToken()
  const headers: Record<string, string> = { Accept: "application/json" }
  if (token) headers["Authorization"] = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/uploads/product-images`, {
      method: "POST",
      headers,
      body: form,
    })
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Network request failed", 0)
  }

  const isJson = response.headers.get("content-type")?.includes("application/json")
  const payload = isJson ? await response.json().catch(() => null) : null
  if (!response.ok) {
    const message = (payload && (payload.message || payload.error)) || `Upload failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return (payload?.files as UploadedImage[]) ?? []
}

/* --------------------- CMS Phase 5: Media Library -------------------- */

export interface AdminMediaAsset {
  id: string
  url: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  altUa: string
  altRu: string
  altEn: string
  folder: string
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export async function adminGetMedia(opts: { folder?: string; includeArchived?: boolean } = {}): Promise<
  AdminMediaAsset[]
> {
  const params = new URLSearchParams()
  if (opts.folder) params.set("folder", opts.folder)
  if (opts.includeArchived) params.set("includeArchived", "true")
  const qs = params.toString()
  const data = await adminRequest<{ media: AdminMediaAsset[] }>(`/api/admin/media${qs ? `?${qs}` : ""}`, {
    method: "GET",
  })
  return data.media
}

export async function adminUpdateMedia(
  id: string,
  patch: { altUa?: string; altRu?: string; altEn?: string; isArchived?: boolean },
): Promise<AdminMediaAsset> {
  const data = await adminRequest<{ media: AdminMediaAsset }>(`/api/admin/media/${id}`, {
    method: "PATCH",
    body: patch,
  })
  return data.media
}

/** Archives by default; pass { hard: true } to remove the row + file from disk. */
export async function adminDeleteMedia(id: string, opts: { hard?: boolean } = {}): Promise<void> {
  const query = opts.hard ? "?hard=true" : ""
  await adminRequest(`/api/admin/media/${id}${query}`, { method: "DELETE" })
}

/** Uploads to the Media Library (separate from product/page uploads). */
export async function adminUploadMedia(files: File[], folder = ""): Promise<UploadedImage[]> {
  if (!isApiConfigured) throw new ApiError("NEXT_PUBLIC_API_URL is not configured", 0)
  if (files.length === 0) return []

  const form = new FormData()
  if (folder) form.append("folder", folder)
  for (const file of files) form.append("files", file)

  const token = getAdminToken()
  const headers: Record<string, string> = { Accept: "application/json" }
  if (token) headers["Authorization"] = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/uploads/media`, { method: "POST", headers, body: form })
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Network request failed", 0)
  }
  const isJson = response.headers.get("content-type")?.includes("application/json")
  const payload = isJson ? await response.json().catch(() => null) : null
  if (!response.ok) {
    const message = (payload && (payload.message || payload.error)) || `Upload failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return (payload?.files as UploadedImage[]) ?? []
}

/* ---------------------- CMS Phase 5: Navigation --------------------- */

export type NavPlacement = "HEADER" | "FOOTER" | "MOBILE" | "QUICK_LINKS"

export interface AdminNavigationItem {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  placement: NavPlacement
  parentId: string | null
  sortOrder: number
  isActive: boolean
  openInNewTab: boolean
  createdAt: string
  updatedAt: string
}

export type AdminNavigationInput = Partial<Omit<AdminNavigationItem, "id" | "createdAt" | "updatedAt">>

export async function adminGetNavigation(placement?: NavPlacement): Promise<AdminNavigationItem[]> {
  const qs = placement ? `?placement=${placement}` : ""
  const data = await adminRequest<{ items: AdminNavigationItem[] }>(`/api/admin/navigation${qs}`, { method: "GET" })
  return data.items
}

export async function adminCreateNavigationItem(input: AdminNavigationInput): Promise<AdminNavigationItem> {
  const data = await adminRequest<{ item: AdminNavigationItem }>("/api/admin/navigation", {
    method: "POST",
    body: input,
  })
  return data.item
}

export async function adminUpdateNavigationItem(
  id: string,
  input: AdminNavigationInput,
): Promise<AdminNavigationItem> {
  const data = await adminRequest<{ item: AdminNavigationItem }>(`/api/admin/navigation/${id}`, {
    method: "PATCH",
    body: input,
  })
  return data.item
}

export async function adminDeleteNavigationItem(id: string): Promise<void> {
  await adminRequest(`/api/admin/navigation/${id}`, { method: "DELETE" })
}

/* ------------------ CMS Phase 5: Page version history ---------------- */

export interface AdminPageRevision {
  id: string
  pageId: string
  slug: string
  createdById: string | null
  createdAt: string
}

export async function adminGetPageRevisions(slug: string): Promise<AdminPageRevision[]> {
  const data = await adminRequest<{ revisions: AdminPageRevision[] }>(`/api/admin/pages/${slug}/revisions`, {
    method: "GET",
  })
  return data.revisions
}

export async function adminGetPageRevision(
  slug: string,
  id: string,
): Promise<AdminPageRevision & { snapshot: Record<string, unknown> }> {
  const data = await adminRequest<{ revision: AdminPageRevision & { snapshot: Record<string, unknown> } }>(
    `/api/admin/pages/${slug}/revisions/${id}`,
    { method: "GET" },
  )
  return data.revision
}

export async function adminRestorePageRevision(slug: string, id: string): Promise<AdminSitePage> {
  const data = await adminRequest<{ page: AdminSitePage }>(`/api/admin/pages/${slug}/revisions/${id}/restore`, {
    method: "POST",
  })
  return data.page
}

/* ----------------------- CMS Phase 5: Audit log --------------------- */

export interface AdminAuditLogEntry {
  id: string
  action: string
  entityType: string
  entityId: string | null
  details: unknown
  createdAt: string
  admin: { id: string; email: string; name: string | null } | null
}

export async function adminGetAuditLog(
  opts: { limit?: number; entityType?: string; action?: string } = {},
): Promise<AdminAuditLogEntry[]> {
  const params = new URLSearchParams()
  if (opts.limit) params.set("limit", String(opts.limit))
  if (opts.entityType) params.set("entityType", opts.entityType)
  if (opts.action) params.set("action", opts.action)
  const qs = params.toString()
  const data = await adminRequest<{ logs: AdminAuditLogEntry[] }>(`/api/admin/audit-log${qs ? `?${qs}` : ""}`, {
    method: "GET",
  })
  return data.logs
}

/* ------------------------ CMS Phase 5: Backups ---------------------- */

/** Downloads a JSON backup of all CMS content (pages, nav, media, settings). */
export async function adminDownloadBackup(): Promise<void> {
  if (!isApiConfigured) throw new ApiError("NEXT_PUBLIC_API_URL is not configured", 0)
  const token = getAdminToken()
  const headers: Record<string, string> = { Accept: "application/json" }
  if (token) headers["Authorization"] = `Bearer ${token}`
  const response = await fetch(`${API_BASE_URL}/api/admin/backups/export`, { method: "GET", headers })
  if (!response.ok) throw new ApiError(`Backup failed (${response.status})`, response.status)
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `cms-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/* ------------------ CMS Phase 5: Dashboard status ------------------- */

export interface AdminStatus {
  dbConfigured: boolean
  dbReachable: boolean
  source: "database" | "files"
  counts: {
    products: number
    activeProducts: number
    orders: number
    newOrders: number
    users: number
    pages: number
    draftPages: number
    media: number
  }
  recent: { id: string; action: string; entityType: string; entityId: string | null; createdAt: string }[]
}

export async function adminGetStatus(): Promise<AdminStatus> {
  return adminRequest<AdminStatus>("/api/admin/status", { method: "GET" })
}

/**
 * Uploads CMS page images to the ADMIN-only /uploads/page-images endpoint.
 * Stored SEPARATELY from product images (server/public/uploads/pages/…). Same
 * safe multipart pipeline as product uploads.
 */
export async function adminUploadPageImages(slug: string, files: File[]): Promise<UploadedImage[]> {
  if (!isApiConfigured) {
    throw new ApiError("NEXT_PUBLIC_API_URL is not configured", 0)
  }
  if (files.length === 0) return []

  const form = new FormData()
  form.append("slug", slug || "misc")
  for (const file of files) form.append("files", file)

  const token = getAdminToken()
  const headers: Record<string, string> = { Accept: "application/json" }
  if (token) headers["Authorization"] = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/uploads/page-images`, {
      method: "POST",
      headers,
      body: form,
    })
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Network request failed", 0)
  }

  const isJson = response.headers.get("content-type")?.includes("application/json")
  const payload = isJson ? await response.json().catch(() => null) : null
  if (!response.ok) {
    const message = (payload && (payload.message || payload.error)) || `Upload failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return (payload?.files as UploadedImage[]) ?? []
}
