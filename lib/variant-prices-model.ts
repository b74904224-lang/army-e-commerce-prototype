// Pure (React-free) state model for the admin "Ціни варіантів" editor.
// Extracted so the state transitions and serialization are unit-testable
// (see server/scripts/variant-prices.test.ts).
//
// DESIGN (fixes the INHERIT->FIXED trap): the row MODE is stored explicitly
// and NEVER derived from the price value, so switching a row to "Фіксована
// ціна" yields an enabled empty input, not a bounce back to "За запитом".
// Serialization rules:
//   * inherit -> key omitted (falls back to the base product price)
//   * fixed   -> number > 0 (a fixed row with no valid price fails validation
//                and BLOCKS saving — 0 is never written for FIXED)
//   * request -> 0 (the ONLY meaning of 0: explicit "Ціна за запитом")
// Stale keys (options/combinations that no longer exist in the product's
// variant groups) are dropped on serialization — they are never persisted.

export type VariantPriceRowMode = "inherit" | "fixed" | "request"

export interface VariantPriceRow {
  mode: VariantPriceRowMode
  /** Raw input string for the fixed price (kept as typed, e.g. "526.44"). */
  price: string
}

export interface VariantPricesFormState {
  combination: Record<string, VariantPriceRow>
  option: Record<string, VariantPriceRow>
}

export interface VariantPricesJson {
  combination?: Record<string, number>
  option?: Record<string, number>
}

/** Minimal group shape needed by the model (mirrors VariantGroup). */
export interface ModelGroup {
  id: string
  labelUa: string
  options: { id: string; labelUa: string }[]
}

export function optionKey(groupId: string, optionId: string): string {
  return `${groupId}=${optionId}`
}

/** Groups with trimmed, non-empty ids/options only. */
export function cleanGroups(groups: ModelGroup[]): ModelGroup[] {
  return groups
    .map((g) => ({
      id: g.id.trim(),
      labelUa: g.labelUa,
      options: g.options
        .map((o) => ({ id: o.id.trim(), labelUa: o.labelUa }))
        .filter((o) => o.id),
    }))
    .filter((g) => g.id && g.options.length > 0)
}

/** All valid single-option keys for the current groups. */
export function validOptionKeys(groups: ModelGroup[]): Set<string> {
  const keys = new Set<string>()
  for (const g of cleanGroups(groups)) {
    for (const o of g.options) keys.add(optionKey(g.id, o.id))
  }
  return keys
}

export interface ComboRow {
  key: string
  label: string
}

/**
 * Cartesian product of all groups -> full-combination rows. The key is
 * canonical: option keys sorted by groupId, joined with "|". Returns [] when
 * there are no usable groups or the combination count exceeds the safety cap.
 */
export function buildComboRows(groups: ModelGroup[], cap = 200): ComboRow[] {
  const cleaned = cleanGroups(groups)
  if (cleaned.length === 0) return []
  let rows: { parts: { groupId: string; optionId: string }[]; labels: string[] }[] = [
    { parts: [], labels: [] },
  ]
  for (const g of cleaned) {
    const next: typeof rows = []
    for (const row of rows) {
      for (const o of g.options) {
        next.push({
          parts: [...row.parts, { groupId: g.id, optionId: o.id }],
          labels: [...row.labels, o.labelUa || o.id],
        })
      }
    }
    rows = next
    if (rows.length > cap) return []
  }
  return rows.map((r) => ({
    key: r.parts
      .sort((a, b) => (a.groupId < b.groupId ? -1 : a.groupId > b.groupId ? 1 : 0))
      .map((p) => optionKey(p.groupId, p.optionId))
      .join("|"),
    label: r.labels.join(" / "),
  }))
}

/** All valid canonical combination keys for the current groups. */
export function validCombinationKeys(groups: ModelGroup[]): Set<string> {
  return new Set(buildComboRows(groups).map((r) => r.key))
}

/** Stored JSON -> editor rows (value 0 => explicit request; >0 => fixed). */
export function variantPricesFromJson(value: unknown): VariantPricesFormState {
  const state: VariantPricesFormState = { combination: {}, option: {} }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const v = value as Record<string, unknown>
    for (const section of ["combination", "option"] as const) {
      const map = v[section]
      if (map && typeof map === "object" && !Array.isArray(map)) {
        for (const [k, raw] of Object.entries(map as Record<string, unknown>)) {
          const num = typeof raw === "number" ? raw : Number(raw)
          if (!Number.isFinite(num) || num < 0) continue
          state[section][k] =
            num > 0 ? { mode: "fixed", price: String(num) } : { mode: "request", price: "" }
        }
      }
    }
  }
  return state
}

/** Pure reducer: change a row's mode (preserves the typed price string). */
export function setRowMode(
  state: VariantPricesFormState,
  section: "combination" | "option",
  key: string,
  mode: VariantPriceRowMode,
): VariantPricesFormState {
  const prev = state[section][key]
  const next: VariantPriceRow =
    mode === "inherit"
      ? { mode, price: "" }
      : { mode, price: mode === "fixed" ? prev?.price ?? "" : "" }
  return { ...state, [section]: { ...state[section], [key]: next } }
}

/** Pure reducer: change a fixed row's price input (keeps mode = fixed). */
export function setRowPrice(
  state: VariantPricesFormState,
  section: "combination" | "option",
  key: string,
  price: string,
): VariantPricesFormState {
  return { ...state, [section]: { ...state[section], [key]: { mode: "fixed", price } } }
}

export interface RowValidationError {
  section: "combination" | "option"
  key: string
}

/**
 * Validation before save: every FIXED row (that survives stale-key filtering)
 * must carry a parseable price > 0. Returns the offending rows.
 */
export function validateVariantPriceRows(
  state: VariantPricesFormState,
  groups: ModelGroup[],
): RowValidationError[] {
  const optKeys = validOptionKeys(groups)
  const comboKeys = validCombinationKeys(groups)
  const errors: RowValidationError[] = []
  for (const [section, valid] of [
    ["option", optKeys],
    ["combination", comboKeys],
  ] as const) {
    for (const [key, row] of Object.entries(state[section])) {
      if (!valid.has(key)) continue // stale — dropped on save, never blocks it
      if (row.mode !== "fixed") continue
      const num = Number.parseFloat(row.price)
      if (!Number.isFinite(num) || num <= 0) errors.push({ section, key })
    }
  }
  return errors
}

/**
 * Editor rows -> JSON payload. Only keys valid for the CURRENT groups are
 * written (stale keys from renamed/removed variants are dropped); "inherit"
 * rows are omitted; "request" rows are written as 0; "fixed" rows as their
 * parsed price (validateVariantPriceRows guarantees it is > 0 by save time).
 */
export function variantPricesToJson(
  state: VariantPricesFormState,
  groups: ModelGroup[],
): VariantPricesJson {
  const optKeys = validOptionKeys(groups)
  const comboKeys = validCombinationKeys(groups)
  const out: VariantPricesJson = {}
  for (const [section, valid] of [
    ["option", optKeys],
    ["combination", comboKeys],
  ] as const) {
    const map: Record<string, number> = {}
    for (const [key, row] of Object.entries(state[section])) {
      if (!valid.has(key)) continue
      if (row.mode === "request") map[key] = 0
      else if (row.mode === "fixed") {
        const num = Number.parseFloat(row.price)
        if (Number.isFinite(num) && num > 0) map[key] = num
      }
    }
    if (Object.keys(map).length > 0) out[section] = map
  }
  return out
}
