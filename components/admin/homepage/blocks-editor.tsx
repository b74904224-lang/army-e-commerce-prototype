"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Loader2, Save, Trash2, Plus } from "lucide-react"
import {
  adminCreateHomepageSection,
  adminUpdateHomepageSection,
  adminDeleteHomepageSection,
  type AdminHomepageSection,
} from "@/lib/admin-api"
import { LocalizedFields, type LocalizedValue } from "./localized-fields"
import { HomepageImageField } from "./homepage-image-field"

function toLocalized(
  section: AdminHomepageSection,
  prefix: "title" | "content" | "buttonText",
): LocalizedValue {
  return {
    ua: section[`${prefix}Ua`] ?? "",
    ru: section[`${prefix}Ru`] ?? "",
    en: section[`${prefix}En`] ?? "",
  }
}

function BlockRow({ section, onChanged }: { section: AdminHomepageSection; onChanged: () => void }) {
  const [title, setTitle] = useState<LocalizedValue>(() => toLocalized(section, "title"))
  const [content, setContent] = useState<LocalizedValue>(() => toLocalized(section, "content"))
  const [buttonText, setButtonText] = useState<LocalizedValue>(() => toLocalized(section, "buttonText"))
  const [buttonUrl, setButtonUrl] = useState(section.buttonUrl ?? "")
  const [image, setImage] = useState<string | null>(section.image)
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
        buttonTextUa: buttonText.ua,
        buttonTextRu: buttonText.ru,
        buttonTextEn: buttonText.en,
        buttonUrl: buttonUrl.trim() || null,
        image: image || null,
        isActive,
        sortOrder: Number.parseInt(sortOrder, 10) || 0,
      })
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти блок.")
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
      setError(e instanceof Error ? e.message : "Не вдалося видалити блок.")
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`block-order-${section.id}`} className="text-xs text-muted-foreground">
            Порядок
          </Label>
          <Input
            id={`block-order-${section.id}`}
            type="number"
            value={sortOrder}
            className="w-24"
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch id={`block-active-${section.id}`} checked={isActive} onCheckedChange={setIsActive} />
          <Label htmlFor={`block-active-${section.id}`} className="text-sm text-muted-foreground">
            Показувати
          </Label>
        </div>
      </div>

      <LocalizedFields idPrefix={`block-title-${section.id}`} label="Заголовок" value={title} onChange={setTitle} />
      <LocalizedFields idPrefix={`block-body-${section.id}`} label="Текст" value={content} onChange={setContent} multiline />
      <LocalizedFields idPrefix={`block-btn-${section.id}`} label="Текст кнопки (необовʼязково)" value={buttonText} onChange={setButtonText} />
      <div className="flex flex-col gap-2">
        <Label htmlFor={`block-url-${section.id}`}>Посилання кнопки</Label>
        <Input
          id={`block-url-${section.id}`}
          value={buttonUrl}
          placeholder="/catalog"
          onChange={(e) => setButtonUrl(e.target.value)}
        />
      </div>
      <HomepageImageField label="Зображення (необовʼязково)" value={image} folder="homepage-blocks" onChange={setImage} />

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

export function BlocksEditor({ blocks, onReload }: { blocks: AdminHomepageSection[]; onReload: () => void }) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAdd() {
    setAdding(true)
    setError(null)
    try {
      await adminCreateHomepageSection({
        type: "BLOCK",
        titleUa: "Новий блок",
        titleRu: "Новый блок",
        titleEn: "New block",
        sortOrder: blocks.length,
      })
      onReload()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося додати блок.")
    } finally {
      setAdding(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Текстові блоки</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Довільні секції з текстом, зображенням і кнопкою.</p>
        </div>
        <Button type="button" size="sm" variant="outline" className="gap-1 bg-transparent" onClick={handleAdd} disabled={adding}>
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Додати
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Немає текстових блоків.</p>
        ) : (
          blocks.map((b, i) => (
            <div key={b.id}>
              {i > 0 ? <Separator className="mb-4" /> : null}
              <BlockRow section={b} onChanged={onReload} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
