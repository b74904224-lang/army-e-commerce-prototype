// Variant-level pricing (ADDITIVE feature).
//
// A product may price its selectable variants via `Product.variantPrices`:
//
//   {
//     "combination": { "color=black|thickness=15mm": 600 },
//     "option":      { "thickness=15mm": 526.44 }
//   }
//
// KEYS are built ONLY from stable ids (groupId / optionId) — never from
// localized labels:
//   * option key       : `${groupId}=${optionId}`
//   * combination key  : option keys of ALL selected groups, sorted by groupId
//                        and joined with "|", e.g. "color=black|thickness=15mm"
//
// VALUES:
//   * number > 0  -> fixed price in the product currency (UAH)
//   * 0           -> explicit "price on request" override for that key
//   * missing key -> fall through to the next resolution step
//
// RESOLUTION ORDER (see resolveVariantPrice):
//   1. exact combination price (full selected set)
//   2. option price when it unambiguously applies to the selection
//   3. base product price (priceMode FIXED / price > 0)
//   4. null -> "Ціна за запитом"
//
// The same logic is mirrored on the frontend in lib/catalog.ts
// (resolveVariantPrice / effectiveUnitPrice). Keep both in sync.

export interface VariantPrices {
  /** Exact full-combination prices, keyed by the sorted combination key. */
  combination?: Record<string, number>
  /** Single-option prices, keyed by `${groupId}=${optionId}`. */
  option?: Record<string, number>
}

/** One selected variant reference (stable ids only). */
export interface VariantSelectionRef {
  groupId: string
  optionId: string
}

/** `${groupId}=${optionId}` — the stable single-option key. */
export function optionPriceKey(groupId: string, optionId: string): string {
  return `${groupId}=${optionId}`
}

/**
 * Deterministic combination key for a full selection: option keys sorted by
 * groupId and joined with "|". Selections in any order produce the same key.
 */
export function combinationPriceKey(selections: VariantSelectionRef[]): string {
  return [...selections]
    .sort((a, b) => (a.groupId < b.groupId ? -1 : a.groupId > b.groupId ? 1 : 0))
    .map((s) => optionPriceKey(s.groupId, s.optionId))
    .join("|")
}

function sanitizePriceMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof k !== "string" || k.length === 0 || k.length > 300) continue
      const num = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN
      if (Number.isFinite(num) && num >= 0) out[k] = num
    }
  }
  return out
}

/**
 * Coerces an arbitrary JSON value into a safe VariantPrices object.
 * Unknown keys/shapes are dropped; numeric strings are coerced; negatives and
 * non-finite values are rejected. Always returns a plain serializable object.
 */
export function sanitizeVariantPrices(value: unknown): VariantPrices {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const v = value as Record<string, unknown>
  const combination = sanitizePriceMap(v.combination)
  const option = sanitizePriceMap(v.option)
  const out: VariantPrices = {}
  if (Object.keys(combination).length > 0) out.combination = combination
  if (Object.keys(option).length > 0) out.option = option
  return out
}

/** True when the object carries at least one price entry. */
export function hasVariantPrices(value: VariantPrices | undefined | null): boolean {
  if (!value) return false
  return (
    Object.keys(value.combination ?? {}).length > 0 ||
    Object.keys(value.option ?? {}).length > 0
  )
}

export interface ResolveInput {
  /** Base price: number > 0 means a fixed base price; 0/undefined = request. */
  price?: number | null
  variantPrices?: VariantPrices | null
}

/**
 * Resolves the authoritative unit price for a product + variant selection.
 *
 * Returns a number > 0 (fixed price) or `null` ("Ціна за запитом").
 * Products without variantPrices behave EXACTLY as before: base price or null.
 */
export function resolveVariantPrice(
  product: ResolveInput,
  selections: VariantSelectionRef[],
): number | null {
  const vp = product.variantPrices ?? undefined
  const basePrice =
    typeof product.price === "number" && product.price > 0 ? product.price : null

  if (vp && selections.length > 0) {
    // 1. Exact combination of the full current selection.
    const combo = vp.combination ?? {}
    const comboKey = combinationPriceKey(selections)
    if (Object.prototype.hasOwnProperty.call(combo, comboKey)) {
      const value = combo[comboKey]
      return value > 0 ? value : null // 0 = explicit price-on-request
    }

    // 2. Option-level price that unambiguously applies to this selection.
    const option = vp.option ?? {}
    const hits: number[] = []
    for (const s of selections) {
      const key = optionPriceKey(s.groupId, s.optionId)
      if (Object.prototype.hasOwnProperty.call(option, key)) hits.push(option[key])
    }
    if (hits.length > 0) {
      const first = hits[0]
      const consistent = hits.every((h) => h === first)
      // Conflicting option prices for one selection are ambiguous — fall back
      // to the base price rather than guessing.
      if (consistent) return first > 0 ? first : null
    }
  }

  // 3 + 4. Base price or price-on-request.
  return basePrice
}
