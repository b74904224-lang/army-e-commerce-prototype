"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Loader2, Save } from "lucide-react"
import { adminUpdateHomepage, type AdminHomepageSection } from "@/lib/admin-api"
import { LocalizedFields, type LocalizedValue } from "./localized-fields"

function toLocalized(
  section: AdminHomepageSection | null,
  prefix: "title" | "content",
): LocalizedValue {
  return {
    ua: section?.[`${prefix}Ua`] ?? "",
    ru: section?.[`${prefix}Ru`] ?? "",
    en: section?.[`${prefix}En`] ?? "",
  }
}

export function NewArrivalsEditor({ newArrivals }: { newArrivals: AdminHomepageSection | null }) {
  const [title, setTitle] = useState<LocalizedValue>(() => toLocalized(newArrivals, "title"))
  const [content, setContent] = useState<LocalizedValue>(() => toLocalized(newArrivals, "content"))
  const initialLimit = typeof newArrivals?.data?.limit === "number" ? String(newArrivals.data.limit) : ""
  const [limit, setLimit] = useState(initialLimit)
  const [isActive, setIsActive] = useState(newArrivals?.isActive ?? true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setSaving(true)
    setError(null)
    setSaved(false)
    const parsedLimit = Number.parseInt(limit, 10)
    try {
      await adminUpdateHomepage({
        newArrivals: {
          titleUa: title.ua,
          titleRu: title.ru,
          titleEn: title.en,
          contentUa: content.ua,
          contentRu: content.ru,
          contentEn: content.en,
          data: { limit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : null },
          isActive,
        },
      })
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти блок новинок.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Блок «Новинки»</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Тут лише заголовок і кількість. Самі товари-новинки керуються у розділі «Новинки».
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="na-active" checked={isActive} onCheckedChange={(v) => { setIsActive(v); setSaved(false) }} />
          <Label htmlFor="na-active" className="text-sm text-muted-foreground">
            Показувати
          </Label>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <LocalizedFields idPrefix="na-title" label="Заголовок" value={title} onChange={(v) => { setTitle(v); setSaved(false) }} />
        <LocalizedFields idPrefix="na-content" label="Підзаголовок (необовʼязково)" value={content} onChange={(v) => { setContent(v); setSaved(false) }} multiline />
        <div className="flex flex-col gap-2">
          <Label htmlFor="na-limit">Максимум товарів (порожньо = всі)</Label>
          <Input
            id="na-limit"
            type="number"
            min={1}
            value={limit}
            placeholder="напр. 8"
            className="max-w-40"
            onChange={(e) => { setLimit(e.target.value); setSaved(false) }}
          />
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {saved && !error ? <p className="text-sm text-foreground">Збережено.</p> : null}

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Зберегти блок
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
