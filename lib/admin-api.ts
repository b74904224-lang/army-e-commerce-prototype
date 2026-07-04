// Admin API client — talks to the protected /api/admin/* endpoints on the
// external backend. Kept SEPARATE from the customer api-client:
//   * its own token key (army_admin_token), so admin and customer sessions
//     never collide;
//   * every request carries the admin bearer token.
//
// When NEXT_PUBLIC_API_URL is not configured, the admin area shows an
// "Admin access is not configured yet" state instead of calling anything.

import { API_BASE_URL, isApiConfigured, ApiError } from "./api-client"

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

export interface AdminProfile {
  email: string
  name: string | null
  role: string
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
  specs: unknown
  updatedAt: string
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
  specs?: unknown
  isActive?: boolean
  sortOrder?: number
}

export interface AdminOrderItem {
  id: string
  productSlug: string
  productTitle: string
  quantity: number
  priceMode: "REQUEST" | "FIXED"
  price: number | null
}

export interface AdminOrder {
  id: string
  orderNumber: string
  customerName: string
  customerPhone: string
  customerEmail: string | null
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
  role: "USER" | "ADMIN"
  createdAt: string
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

export async function adminUpdateOrderStatus(id: string, status: AdminOrder["status"]) {
  return adminRequest(`/api/admin/orders/${id}/status`, { method: "PATCH", body: { status } })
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
