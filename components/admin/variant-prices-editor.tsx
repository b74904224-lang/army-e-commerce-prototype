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
// Row modes: "Успадкувати" (no entry -> base price), "Фіксована" (number > 0,
// validated on save), "За запитом" (stored as 0 — the ONLY meaning of 0).
// The MODE is explicit state — switching to "Фіксована" opens an enabled empty
// input and never bounces back (see lib/variant-prices-model.ts).
// Stale keys of removed/renamed variants are dropped when the product is saved.

import type { VariantGroup } from "./variant-options-editor"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  buildComboRows,
  cleanGroups,
  optionKey,
  setRowMode,
  setRowPrice,
  type VariantPriceRowMode,
  type VariantPricesFormState,
} from "@/lib/variant-prices-model"

interface VariantPricesEditorProps {
  groups: VariantGroup[]
  value: VariantPricesFormState
  onChange: (next: VariantPricesFormState) => void
  currency: string
  /** Keys of rows that failed save-validation (fixed mode without price). */
  invalidKeys?: Set<string>
}

export function VariantPricesEditor({
  groups,
  value,
  onChange,
  currency,
  invalidKeys,
}: VariantPricesEditorProps) {
  const optionGroups = cleanGroups(groups)
  const comboRows = buildComboRows(groups)
  const multiGroup = optionGroups.length > 1

  function Row({
    section,
    rowKey,
    label,
  }: {
    section: "combination" | "option"
    rowKey: string
    label: string
  }) {
    const row = value[section][rowKey] ?? { mode: "inherit" as const, price: "" }
    const invalid = invalidKeys?.has(`${section}:${rowKey}`) ?? false
    return (
      <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_180px_150px]">
        <span className="truncate text-sm text-foreground" title={rowKey}>
          {label}
        </span>
        <Select
          value={row.mode}
          onValueChange={(m) => onChange(setRowMode(value, section, rowKey, m as VariantPriceRowMode))}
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
            min="0.01"
            className={`h-9 ${invalid ? "border-destructive ring-1 ring-destructive" : ""}`}
            disabled={row.mode !== "fixed"}
            value={row.mode === "fixed" ? row.price : ""}
            placeholder={row.mode === "fixed" ? "0.00" : "—"}
            aria-invalid={invalid}
            onChange={(e) => onChange(setRowPrice(value, section, rowKey, e.target.value))}
          />
          <span className="text-xs text-muted-foreground">{currency}</span>
        </div>
      </div>
    )
  }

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
        варіантів; ціни варіантів, яких більше не існує, прибираються під час збереження.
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
                rowKey={optionKey(g.id, o.id)}
                label={o.labelUa || o.id}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Combination-level prices (meaningful with 2+ groups). */}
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
