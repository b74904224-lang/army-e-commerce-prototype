"use client"

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface SpecRow {
  nameUa: string
  valueUa: string
  nameRu: string
  valueRu: string
  nameEn: string
  valueEn: string
}

export function emptySpecRow(): SpecRow {
  return { nameUa: "", valueUa: "", nameRu: "", valueRu: "", nameEn: "", valueEn: "" }
}

interface SpecsEditorProps {
  rows: SpecRow[]
  onChange: (rows: SpecRow[]) => void
}

/**
 * Friendly characteristics editor. Each row is one characteristic with a
 * name+value per language, replacing the raw JSON textarea for everyday edits.
 */
export function SpecsEditor({ rows, onChange }: SpecsEditorProps) {
  function update(index: number, patch: Partial<SpecRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }
  function remove(index: number) {
    onChange(rows.filter((_, i) => i !== index))
  }
  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= rows.length) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
          Характеристик ще немає. Додайте першу нижче.
        </p>
      ) : null}

      {rows.map((row, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-md border border-border p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Характеристика {index + 1}</span>
            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                aria-label="Вгору"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
                aria-label="Вниз"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => remove(index)}
                aria-label="Видалити характеристику"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <LangPair
              lang="UA"
              name={row.nameUa}
              value={row.valueUa}
              onName={(v) => update(index, { nameUa: v })}
              onValue={(v) => update(index, { valueUa: v })}
            />
            <LangPair
              lang="RU"
              name={row.nameRu}
              value={row.valueRu}
              onName={(v) => update(index, { nameRu: v })}
              onValue={(v) => update(index, { valueRu: v })}
            />
            <LangPair
              lang="EN"
              name={row.nameEn}
              value={row.valueEn}
              onName={(v) => update(index, { nameEn: v })}
              onValue={(v) => update(index, { valueEn: v })}
            />
          </div>
        </div>
      ))}

      <Button type="button" variant="outline" size="sm" className="w-fit gap-2 bg-transparent" onClick={() => onChange([...rows, emptySpecRow()])}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Додати характеристику
      </Button>
    </div>
  )
}

function LangPair({
  lang,
  name,
  value,
  onName,
  onValue,
}: {
  lang: string
  name: string
  value: string
  onName: (v: string) => void
  onValue: (v: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">Назва {lang}</Label>
      <Input value={name} onChange={(e) => onName(e.target.value)} placeholder={`Напр. Матеріал`} />
      <Label className="text-xs text-muted-foreground">Значення {lang}</Label>
      <Input value={value} onChange={(e) => onValue(e.target.value)} placeholder={`Напр. Нейлон`} />
    </div>
  )
}
