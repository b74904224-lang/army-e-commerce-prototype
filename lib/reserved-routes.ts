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

const CYRILLIC_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ж: "zh",
  з: "z", и: "y", і: "i", ї: "i", й: "i", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts",
  ч: "ch", ш: "sh", щ: "shch", ь: "", ю: "iu", я: "ia", ъ: "", ы: "y", э: "e",
  ё: "e",
}

/**
 * Generates a URL-safe slug from a (possibly Cyrillic) title: transliterates
 * to latin, lowercases, and collapses non-alphanumerics into single hyphens.
 */
export function slugify(input: string): string {
  return String(input ?? "")
    .trim()
    .toLowerCase()
    .split("")
    .map((ch) => (ch in CYRILLIC_MAP ? CYRILLIC_MAP[ch] : ch))
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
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
