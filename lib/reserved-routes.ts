// Reserved top-level route slugs that a manager-created CMS page must never
// use. This MIRRORS the authoritative list in server/src/store/pages.ts
// (RESERVED_SLUGS): the backend enforces it on write, and this copy powers
// instant client-side validation in the admin UI. Keep the two in sync.

export const RESERVED_SLUGS: readonly string[] = [
  "",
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
  "nav",
  "sitemap.xml",
  "robots.txt",
]

const RESERVED_SET = new Set(RESERVED_SLUGS)

/** Lowercases + trims a candidate slug (no full validation). */
export function normalizeSlug(input: string): string {
  return String(input ?? "")
    .trim()
    .toLowerCase()
}

/** True when the slug collides with a reserved system route. */
export function isReservedSlug(slug: string): boolean {
  return RESERVED_SET.has(normalizeSlug(slug))
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Validates a candidate CMS slug. Returns an error message (Ukrainian) when
 * invalid, or null when the slug is acceptable.
 */
export function validateSlug(slug: string): string | null {
  const value = normalizeSlug(slug)
  if (!value) return "Введіть слаг."
  if (/\s/.test(slug)) return "Слаг не може містити пробілів."
  if (!SLUG_PATTERN.test(value)) {
    return "Лише малі латинські літери, цифри та дефіс (напр. wholesale, size-guide)."
  }
  if (isReservedSlug(value)) return "Цей слаг зарезервовано системним маршрутом."
  return null
}
