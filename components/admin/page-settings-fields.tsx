"use client"

// Shared navigation + presentation controls for the CMS page editor (create &
// edit). Purely presentational: it renders inputs and calls back on change.

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export type PageTypeValue = "DEFAULT" | "LANDING" | "INFO"

export interface PageSettingsValues {
  isActive: boolean
  showInHeader: boolean
  showInFooter: boolean
  sortOrder: number
  pageType: PageTypeValue
  coverImage: string
}

const PAGE_TYPES: { value: PageTypeValue; label: string }[] = [
  { value: "DEFAULT", label: "Звичайна" },
  { value: "INFO", label: "Інформаційна" },
  { value: "LANDING", label: "Лендинг" },
]

export function PageSettingsFields({
  value,
  onChange,
}: {
  value: PageSettingsValues
  onChange: (next: PageSettingsValues) => void
}) {
  const set = (patch: Partial<PageSettingsValues>) => onChange({ ...value, ...patch })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Налаштування та навігація</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <Switch id="ps-active" checked={value.isActive} onCheckedChange={(v) => set({ isActive: v })} />
          <Label htmlFor="ps-active">Активна (показувати сторінку на сайті)</Label>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <div className="flex items-center gap-3">
            <Switch
              id="ps-header"
              checked={value.showInHeader}
              onCheckedChange={(v) => set({ showInHeader: v })}
            />
            <Label htmlFor="ps-header">Показувати в шапці (меню)</Label>
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id="ps-footer"
              checked={value.showInFooter}
              onCheckedChange={(v) => set({ showInFooter: v })}
            />
            <Label htmlFor="ps-footer">Показувати в футері</Label>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-sort">Порядок сортування</Label>
            <Input
              id="ps-sort"
              type="number"
              value={Number.isFinite(value.sortOrder) ? value.sortOrder : 0}
              onChange={(e) => set({ sortOrder: Number.parseInt(e.target.value, 10) || 0 })}
            />
            <p className="text-xs text-muted-foreground">Менше число — вище в списку.</p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-type">Тип сторінки</Label>
            <select
              id="ps-type"
              value={value.pageType}
              onChange={(e) => set({ pageType: e.target.value as PageTypeValue })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {PAGE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-cover">Обкладинка (URL, необов&apos;язково)</Label>
            <Input
              id="ps-cover"
              value={value.coverImage}
              onChange={(e) => set({ coverImage: e.target.value })}
              placeholder="https://…"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
