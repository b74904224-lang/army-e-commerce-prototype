// Filesystem paths + helpers for admin-uploaded product images.
//
// Uploaded files live UNDER the backend's own public/ directory:
//   server/public/uploads/products/{slug}/{uuid}.webp
// and are served publicly by Express at:
//   /uploads/products/{slug}/{uuid}.webp
//
// This is intentionally SEPARATE from the storefront's bundled product photos
// (Next.js public/images/products-real/...). Those old photos are never touched
// by this code and keep working exactly as before.

import path from "node:path"
import { fileURLToPath } from "node:url"

const moduleDir = path.dirname(fileURLToPath(import.meta.url))

// From both dist/lib and src/lib this resolves to the `server/` root, so the
// upload location is identical in dev (tsx) and production (node dist/…).
export const SERVER_ROOT = path.resolve(moduleDir, "../../")

/** Absolute path to the publicly-served directory (server/public). */
export const PUBLIC_DIR = path.join(SERVER_ROOT, "public")

/** Absolute path to the uploads root (server/public/uploads). Served at /uploads. */
export const UPLOADS_DIR = path.join(PUBLIC_DIR, "uploads")

/** Absolute path to product image uploads (server/public/uploads/products). */
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_DIR, "products")

/**
 * Absolute path to CMS page image uploads (server/public/uploads/pages).
 * INTENTIONALLY separate from PRODUCT_UPLOADS_DIR so page images never mix with
 * product photos and product upload logic is left completely untouched.
 */
export const PAGE_UPLOADS_DIR = path.join(UPLOADS_DIR, "pages")

/**
 * Absolute path to CMS Media Library uploads (server/public/uploads/media).
 * INTENTIONALLY separate from product + page uploads. Nothing here ever touches
 * public/images/products-real or the product upload folder.
 */
export const MEDIA_UPLOADS_DIR = path.join(UPLOADS_DIR, "media")

/**
 * Sanitizes a product slug into a safe folder name. Prevents path traversal by
 * stripping anything outside [a-z0-9-_]. Falls back to "misc" when empty.
 */
export function safeSlugFolder(slug: unknown): string {
  const cleaned = String(slug ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]/g, "")
    .slice(0, 120)
  return cleaned || "misc"
}
