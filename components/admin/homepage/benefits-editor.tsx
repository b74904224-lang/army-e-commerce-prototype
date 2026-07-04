"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Loader2, Save, Trash2, Plus } from "lucide-react"
import {
  adminCreateHomepageSection,
  adminUpdateHomepageSection,
  adminDeleteHomepageSection,
  type AdminHomepageSection,
} from "@/lib/admin-api"
import { BENEFIT_ICONS } from "@/components/benefits-section"
import { LocalizedFields, type LocalizedValue } from "./localized-fields"

const ICON_NAMES = Object.keys(BENEFIT_ICONS)

function toLocalized(section: AdminHomepageSection, prefix: "title" | "content"): LocalizedValue {
  return {
    ua: section[`${prefix}Ua`] ?? "",
    ru: section[`${prefix}Ru`] ?? "",
    en: section[`${prefix}En`] ?? "",
  }
}

function BenefitRow({ section, onChanged }: { section: AdminHomepageSection; onChanged: () => void }) {
  const [title, setTitle] = useState<LocalizedValue>(() => toLocalized(section, "title"))
  const [content, setContent] = useState<LocalizedValue>(() => toLocalized(section, "content"))
  const [icon, setIcon] = useState<string>(
    typeof section.data?.icon === "string" && ICON_NAMES.includes(section.data.icon as string)
      ? (section.data.icon as string)
      : ICON_NAMES[0],
  )
  const [isActive, setIsActive] = useState(section.isActive)
  const [sortOrder, setSortOrder] = useState(String(section.sortOrder))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setBusy(true)
    setError(null)
    try {
      await adminUpdateHomepageSection(section.id, {
        titleUa: title.ua,
        titleRu: title.ru,
        titleEn: title.en,
        contentUa: content.ua,
        contentRu: content.ru,
        contentEn: content.en,
        data: { icon },
        isActive,
        sortOrder: Number.parseInt(sortOrder, 10) || 0,
      })
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти перевагу.")
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    setError(null)
    try {
      await adminDeleteHomepageSection(section.id, { hard: true })
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося видалити перевагу.")
      setBusy(false)
    }
  }

  const IconPreview = BENEFIT_ICONS[icon] ?? BENEFIT_ICONS[ICON_NAMES[0]]

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Іконка</Label>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded border border-border bg-muted">
              <IconPreview className="h-4 w-4" aria-hidden="true" />
            </div>
            <Select value={icon} onValueChange={setIcon}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ICON_NAMES.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={`benefit-order-${section.id}`} className="text-xs text-muted-foreground">
            Порядок
          </Label>
          <Input
            id={`benefit-order-${section.id}`}
            type="number"
            value={sortOrder}
            className="w-24"
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch id={`benefit-active-${section.id}`} checked={isActive} onCheckedChange={setIsActive} />
          <Label htmlFor={`benefit-active-${section.id}`} className="text-sm text-muted-foreground">
            Показувати
          </Label>
        </div>
      </div>

      <LocalizedFields idPrefix={`benefit-title-${section.id}`} label="Заголовок" value={title} onChange={setTitle} />
      <LocalizedFields idPrefix={`benefit-desc-${section.id}`} label="Опис" value={content} onChange={setContent} multiline />

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="sm" className="gap-1 text-destructive" onClick={handleDelete} disabled={busy}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Видалити
        </Button>
        <Button type="button" size="sm" onClick={handleSave} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Зберегти
        </Button>
      </div>
    </div>
  )
}

export function BenefitsEditor({ benefits, onReload }: { benefits: AdminHomepageSection[]; onReload: () => void }) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAdd() {
    setAdding(true)
    setError(null)
    try {
      await adminCreateHomepageSection({
        type: "BENEFIT",
        titleUa: "Нова перевага",
        titleRu: "Новое преимущество",
        titleEn: "New benefit",
        data: { icon: ICON_NAMES[0] },
        sortOrder: benefits.length,
      })
      onReload()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося додати перевагу.")
    } finally {
      setAdding(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Переваги</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Блок з іконками під банером. Порожньо = стандартні переваги.</p>
        </div>
        <Button type="button" size="sm" variant="outline" className="gap-1 bg-transparent" onClick={handleAdd} disabled={adding}>
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Додати
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {benefits.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Немає власних переваг. На сайті показуються стандартні. Натисніть «Додати», щоб задати свої.
          </p>
        ) : (
          benefits.map((b, i) => (
            <div key={b.id}>
              {i > 0 ? <Separator className="mb-4" /> : null}
              <BenefitRow section={b} onChanged={onReload} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
