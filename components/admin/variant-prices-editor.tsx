"use client"

// Admin UI for per-variant prices. The manager NEVER edits JSON by hand:
// rows are generated automatically from the product's CURRENT variant groups.
//
//   * "Ціна за опцією"      — one row per option of each group; use when the
//                             price depends on a SINGLE parameter (thickness).
//   * "Ціна за комбінацією" — one row per full combination of all groups; use
//                             when the price depends on the parameter mix
//                             (color + thickness).
//
// Row modes: "Успадкувати" (no entry -> falls back to the base price),
// "Фіксована" (number > 0), "За запитом" (stored as 0 -> explicit override).
// Resolution on the storefront/backend: combination > option > base price.
//
// Keys use STABLE ids only (groupId/optionId), e.g. "color=black|thickness=15mm".
// Entries whose keys no longer match any current row (e.g. after renaming an
// option id) are PRESERVED untouched, so saving never destroys stored prices.

import { useMemo } from "react"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { VariantGroup } from "./variant-options-editor"

export interface VariantPricesJson {
  combination?: Record<string, number>
  option?: Record<string, number>
}

/** Editor state: raw JSON maps (numbers) + no extra normalization. */
export interface VariantPricesState {
  combination: Record<string, number>
  option: Record<string, number>
}

export function variantPricesFromJson(value: unknown): VariantPricesState {
  const state: VariantPricesState = { combination: {}, option: {} }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const v = value as Record<string, unknown>
    for (const [section, target] of [
      ["combination", state.combination],
      ["option", state.option],
    ] as const) {
      const map = v[section]
      if (map && typeof map === "object" && !Array.isArray(map)) {
        for (const [k, raw] of Object.entries(map as Record<string, unknown>)) {
          const num = typeof raw === "number" ? raw : Number(raw)
          if (Number.isFinite(num) && num >= 0) target[k] = num
        }
      }
    }
  }
  return state
}

/** Serializes the state back to the JSON payload (drops empty sections). */
export function variantPricesToJson(state: VariantPricesState): VariantPricesJson {
  const out: VariantPricesJson = {}
  if (Object.keys(state.combination).length > 0) out.combination = { ...state.combination }
  if (Object.keys(state.option).length > 0) out.option = { ...state.option }
  return out
}

function optionKey(groupId: string, optionId: string): string {
  return `${groupId}=${optionId}`
}

interface ComboRow {
  key: string
  label: string
}

/** Cartesian product of all group options -> combination rows (sorted key). */
function buildComboRows(groups: VariantGroup[]): ComboRow[] {
  const cleaned = groups
    .map((g) => ({ id: g.id.trim(), labelUa: g.labelUa, options: g.options.filter((o) => o.id.trim()) }))
    .filter((g) => g.id && g.options.length > 0)
  if (cleaned.length === 0) return []
  let rows: { parts: { groupId: string; optionId: string }[]; labels: string[] }[] = [
    { parts: [], labels: [] },
  ]
  for (const g of cleaned) {
    const next: typeof rows = []
    for (const row of rows) {
      for (const o of g.options) {
        next.push({
          parts: [...row.parts, { groupId: g.id, optionId: o.id.trim() }],
          labels: [...row.labels, o.labelUa || o.id],
        })
      }
    }
    rows = next
    if (rows.length > 200) return [] // safety cap — fall back to option pricing UI
  }
  return rows.map((r) => ({
    key: r.parts
      .sort((a, b) => (a.groupId < b.groupId ? -1 : a.groupId > b.groupId ? 1 : 0))
      .map((p) => optionKey(p.groupId, p.optionId))
      .join("|"),
    label: r.labels.join(" / "),
  }))
}

type RowMode = "inherit" | "fixed" | "request"

function rowMode(map: Record<string, number>, key: string): RowMode {
  if (!Object.prototype.hasOwnProperty.call(map, key)) return "inherit"
  return map[key] > 0 ? "fixed" : "request"
}

interface VariantPricesEditorProps {
  groups: VariantGroup[]
  value: VariantPricesState
  onChange: (next: VariantPricesState) => void
  currency: string
}

export function VariantPricesEditor({ groups, value, onChange, currency }: VariantPricesEditorProps) {
  const comboRows = useMemo(() => buildComboRows(groups), [groups])
  const multiGroup = groups.filter((g) => g.id.trim() && g.options.some((o) => o.id.trim())).length > 1

  function setEntry(section: "combination" | "option", key: string, mode: RowMode, num?: number) {
    const map = { ...value[section] }
    if (mode === "inherit") delete map[key]
    else if (mode === "request") map[key] = 0
    else map[key] = num !== undefined && Number.isFinite(num) && num > 0 ? num : 0
    onChange({ ...value, [section]: map })
  }

  function Row({
    section,
    rowKey,
    label,
  }: {
    section: "combination" | "option"
    rowKey: string
    label: string
  }) {
    const map = value[section]
    const mode = rowMode(map, rowKey)
    const price = mode === "fixed" ? map[rowKey] : undefined
    return (
      <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_170px_140px]">
        <span className="truncate text-sm text-foreground" title={rowKey}>
          {label}
        </span>
        <Select
          value={mode}
          onValueChange={(m) => setEntry(section, rowKey, m as RowMode, price)}
        >
          <SelectTrigger className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="inherit">Успадкувати базову</SelectItem>
            <SelectItem value="fixed">Фіксована ціна</SelectItem>
            <SelectItem value="request">Ціна за запитом</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            step="0.01"
            min="0"
            className="h-9"
            disabled={mode !== "fixed"}
            value={mode === "fixed" && price !== undefined ? String(price) : ""}
            placeholder={mode === "fixed" ? "0.00" : "—"}
            onChange={(e) => {
              const parsed = Number.parseFloat(e.target.value)
              setEntry(section, rowKey, "fixed", Number.isFinite(parsed) ? parsed : 0)
            }}
          />
          <span className="text-xs text-muted-foreground">{currency}</span>
        </div>
      </div>
    )
  }

  const optionGroups = groups
    .map((g) => ({ ...g, id: g.id.trim(), options: g.options.filter((o) => o.id.trim()) }))
    .filter((g) => g.id && g.options.length > 0)

  if (optionGroups.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
        Спочатку додайте групи варіантів вище — тоді тут з&apos;являться рядки цін.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-muted-foreground">
        Пріоритет: <strong>комбінація</strong> → <strong>опція</strong> → базова ціна товару → «Ціна за
        запитом». «Успадкувати базову» — рядок не впливає на ціну. Ключі будуються за стабільними ID
        варіантів, тому перейменування назв нічого не ламає.
      </p>

      {/* Option-level prices */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Ціна за опцією {multiGroup ? "(якщо ціну визначає лише один параметр)" : ""}
        </span>
        {optionGroups.map((g) => (
          <div key={g.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
            <span className="text-xs font-medium text-muted-foreground">{g.labelUa || g.id}</span>
            {g.options.map((o) => (
              <Row
                key={o.id}
                section="option"
                rowKey={optionKey(g.id, o.id.trim())}
                label={o.labelUa || o.id}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Combination-level prices (only meaningful with 2+ groups, but shown
          for single-group products too — the key format simply matches). */}
      {multiGroup && comboRows.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-md border border-border p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Ціна за комбінацією (точна ціна повного набору параметрів)
          </span>
          {comboRows.map((row) => (
            <Row key={row.key} section="combination" rowKey={row.key} label={row.label} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
