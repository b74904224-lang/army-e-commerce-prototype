"use client"

import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface VariantOption {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
}

export interface VariantGroup {
  id: string
  labelUa: string
  labelRu: string
  labelEn: string
  options: VariantOption[]
}

export function emptyOption(): VariantOption {
  return { id: "", labelUa: "", labelRu: "", labelEn: "" }
}

export function emptyGroup(): VariantGroup {
  return { id: "", labelUa: "", labelRu: "", labelEn: "", options: [emptyOption()] }
}

/** Lowercase, hyphenated, ASCII-safe id suggestion from a label. */
export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

interface VariantOptionsEditorProps {
  groups: VariantGroup[]
  onChange: (groups: VariantGroup[]) => void
}

/**
 * Friendly editor for selectable variants (Колір, Товщина, Чохол, Розмір…).
 * Option ids are what per-variant photos are keyed by, so each option keeps a
 * short id field (auto-suggested from its label).
 */
export function VariantOptionsEditor({ groups, onChange }: VariantOptionsEditorProps) {
  function updateGroup(gi: number, patch: Partial<VariantGroup>) {
    onChange(groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)))
  }
  function removeGroup(gi: number) {
    onChange(groups.filter((_, i) => i !== gi))
  }
  function updateOption(gi: number, oi: number, patch: Partial<VariantOption>) {
    onChange(
      groups.map((g, i) =>
        i === gi ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : g,
      ),
    )
  }
  function addOption(gi: number) {
    onChange(groups.map((g, i) => (i === gi ? { ...g, options: [...g.options, emptyOption()] } : g)))
  }
  function removeOption(gi: number, oi: number) {
    onChange(groups.map((g, i) => (i === gi ? { ...g, options: g.options.filter((_, j) => j !== oi) } : g)))
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
          Варіантів немає. Додайте групу варіантів, якщо товар має, напр., кольори чи розміри.
        </p>
      ) : null}

      {groups.map((group, gi) => (
        <div key={gi} className="flex flex-col gap-3 rounded-md border border-border p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Група варіантів {gi + 1}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive hover:text-destructive"
              onClick={() => removeGroup(gi)}
              aria-label="Видалити групу"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <Field label="ID групи" value={group.id} onChange={(v) => updateGroup(gi, { id: v })} placeholder="color" />
            <Field
              label="Назва UA"
              value={group.labelUa}
              onChange={(v) => {
                const patch: Partial<VariantGroup> = { labelUa: v }
                if (!group.id) patch.id = slugifyId(v)
                updateGroup(gi, patch)
              }}
              placeholder="Колір"
            />
            <Field label="Назва RU" value={group.labelRu} onChange={(v) => updateGroup(gi, { labelRu: v })} placeholder="Цвет" />
            <Field label="Назва EN" value={group.labelEn} onChange={(v) => updateGroup(gi, { labelEn: v })} placeholder="Color" />
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">Значення</span>
            {group.options.map((option, oi) => (
              <div key={oi} className="grid items-end gap-2 md:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                <Field
                  label="ID"
                  value={option.id}
                  onChange={(v) => updateOption(gi, oi, { id: v })}
                  placeholder="black"
                />
                <Field
                  label="UA"
                  value={option.labelUa}
                  onChange={(v) => {
                    const patch: Partial<VariantOption> = { labelUa: v }
                    if (!option.id) patch.id = slugifyId(v)
                    updateOption(gi, oi, patch)
                  }}
                  placeholder="Чорний"
                />
                <Field label="RU" value={option.labelRu} onChange={(v) => updateOption(gi, oi, { labelRu: v })} placeholder="Чёрный" />
                <Field label="EN" value={option.labelEn} onChange={(v) => updateOption(gi, oi, { labelEn: v })} placeholder="Black" />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-destructive hover:text-destructive"
                  onClick={() => removeOption(gi, oi)}
                  aria-label="Видалити значення"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="w-fit gap-2 bg-transparent" onClick={() => addOption(gi)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Додати значення
            </Button>
          </div>
        </div>
      ))}

      <Button type="button" variant="outline" size="sm" className="w-fit gap-2 bg-transparent" onClick={() => onChange([...groups, emptyGroup()])}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Додати групу варіантів
      </Button>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}
