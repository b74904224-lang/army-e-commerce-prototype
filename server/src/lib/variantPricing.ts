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

/** Minimal variant-group shape parsed out of a variantOptions JSON value. */
export interface VariantGroupDef {
  id: string
  optionIds: string[]
}

/** Extracts stable group/option ids from a variantOptions JSON value. */
export function parseVariantGroupDefs(variantOptions: unknown): VariantGroupDef[] {
  if (!Array.isArray(variantOptions)) return []
  const defs: VariantGroupDef[] = []
  for (const raw of variantOptions) {
    if (!raw || typeof raw !== "object") continue
    const g = raw as Record<string, unknown>
    const id = typeof g.id === "string" ? g.id.trim() : ""
    if (!id) continue
    const optionIds = Array.isArray(g.options)
      ? (g.options as unknown[])
          .map((o) =>
            o && typeof o === "object" && typeof (o as Record<string, unknown>).id === "string"
              ? ((o as Record<string, unknown>).id as string).trim()
              : "",
          )
          .filter((v) => v.length > 0)
      : []
    if (optionIds.length > 0) defs.push({ id, optionIds })
  }
  return defs
}

/**
 * Validates a (sanitized) VariantPrices object against the product's variant
 * groups. Admin JSON is NOT trusted: every key must reference existing stable
 * ids, and combination keys must cover EVERY group exactly once in canonical
 * (groupId-sorted) order. Returns a list of human-readable problems; an empty
 * list means the object is valid.
 */
export function validateVariantPricesAgainstOptions(
  vp: VariantPrices,
  variantOptions: unknown,
): string[] {
  const problems: string[] = []
  const defs = parseVariantGroupDefs(variantOptions)
  const hasEntries = hasVariantPrices(vp)
  if (!hasEntries) return problems
  if (defs.length === 0) {
    problems.push("variantPrices задано, але товар не має жодної групи варіантів.")
    return problems
  }
  const groupById = new Map(defs.map((d) => [d.id, new Set(d.optionIds)]))

  for (const key of Object.keys(vp.option ?? {})) {
    const eq = key.indexOf("=")
    const groupId = eq > 0 ? key.slice(0, eq) : ""
    const optionId = eq > 0 ? key.slice(eq + 1) : ""
    const options = groupById.get(groupId)
    if (!groupId || !optionId || !options) {
      problems.push(`option-ключ "${key}" посилається на невідому групу.`)
    } else if (!options.has(optionId)) {
      problems.push(`option-ключ "${key}" посилається на невідому опцію групи "${groupId}".`)
    }
  }

  for (const key of Object.keys(vp.combination ?? {})) {
    const parts = key.split("|")
    const seen = new Set<string>()
    let bad = false
    const parsed: { groupId: string; optionId: string }[] = []
    for (const part of parts) {
      const eq = part.indexOf("=")
      const groupId = eq > 0 ? part.slice(0, eq) : ""
      const optionId = eq > 0 ? part.slice(eq + 1) : ""
      const options = groupById.get(groupId)
      if (!groupId || !optionId || !options || !options.has(optionId)) {
        problems.push(`combination-ключ "${key}" містить невідомий варіант "${part}".`)
        bad = true
        break
      }
      if (seen.has(groupId)) {
        problems.push(`combination-ключ "${key}" дублює групу "${groupId}".`)
        bad = true
        break
      }
      seen.add(groupId)
      parsed.push({ groupId, optionId })
    }
    if (bad) continue
    if (seen.size !== defs.length) {
      problems.push(
        `combination-ключ "${key}" має містити рівно по одній опції з КОЖНОЇ групи (${defs
          .map((d) => d.id)
          .join(", ")}).`,
      )
      continue
    }
    const canonical = combinationPriceKey(parsed)
    if (canonical !== key) {
      problems.push(`combination-ключ "${key}" не в канонічному порядку (очікується "${canonical}").`)
    }
  }

  return problems
}

/**
 * Drops entries whose keys no longer match the given variantOptions (stale
 * keys of removed/renamed variants). Used when variantOptions change without
 * an accompanying variantPrices payload.
 */
export function pruneVariantPrices(vp: VariantPrices, variantOptions: unknown): VariantPrices {
  const defs = parseVariantGroupDefs(variantOptions)
  const groupById = new Map(defs.map((d) => [d.id, new Set(d.optionIds)]))
  const keyValid = (pair: string): boolean => {
    const eq = pair.indexOf("=")
    if (eq <= 0) return false
    const options = groupById.get(pair.slice(0, eq))
    return Boolean(options && options.has(pair.slice(eq + 1)))
  }
  const out: VariantPrices = {}
  const option: Record<string, number> = {}
  for (const [k, v] of Object.entries(vp.option ?? {})) {
    if (keyValid(k)) option[k] = v
  }
  const combination: Record<string, number> = {}
  for (const [k, v] of Object.entries(vp.combination ?? {})) {
    const parts = k.split("|")
    const groups = new Set(parts.map((p) => p.slice(0, Math.max(0, p.indexOf("=")))))
    if (
      parts.every(keyValid) &&
      groups.size === parts.length &&
      groups.size === defs.length
    ) {
      combination[k] = v
    }
  }
  if (Object.keys(option).length > 0) out.option = option
  if (Object.keys(combination).length > 0) out.combination = combination
  return out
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
