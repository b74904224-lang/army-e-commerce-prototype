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
import { HomepageImageField } from "./homepage-image-field"

function toLocalized(
  section: AdminHomepageSection | null,
  prefix: "title" | "content" | "buttonText",
): LocalizedValue {
  return {
    ua: section?.[`${prefix}Ua`] ?? "",
    ru: section?.[`${prefix}Ru`] ?? "",
    en: section?.[`${prefix}En`] ?? "",
  }
}

export function HeroEditor({ hero }: { hero: AdminHomepageSection | null }) {
  const [title, setTitle] = useState<LocalizedValue>(() => toLocalized(hero, "title"))
  const [content, setContent] = useState<LocalizedValue>(() => toLocalized(hero, "content"))
  const [buttonText, setButtonText] = useState<LocalizedValue>(() => toLocalized(hero, "buttonText"))
  const [buttonUrl, setButtonUrl] = useState(hero?.buttonUrl ?? "")
  const [image, setImage] = useState<string | null>(hero?.image ?? null)
  const [isActive, setIsActive] = useState(hero?.isActive ?? true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSave() {
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await adminUpdateHomepage({
        hero: {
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
        },
      })
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти головний банер.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">Головний банер (Hero)</CardTitle>
        <div className="flex items-center gap-2">
          <Switch id="hero-active" checked={isActive} onCheckedChange={(v) => { setIsActive(v); setSaved(false) }} />
          <Label htmlFor="hero-active" className="text-sm text-muted-foreground">
            Показувати
          </Label>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <LocalizedFields idPrefix="hero-title" label="Заголовок" value={title} onChange={(v) => { setTitle(v); setSaved(false) }} />
        <LocalizedFields idPrefix="hero-content" label="Підзаголовок" value={content} onChange={(v) => { setContent(v); setSaved(false) }} multiline />
        <LocalizedFields idPrefix="hero-btn" label="Текст кнопки" value={buttonText} onChange={(v) => { setButtonText(v); setSaved(false) }} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="hero-url">Посилання кнопки</Label>
          <Input
            id="hero-url"
            value={buttonUrl}
            placeholder="/catalog"
            onChange={(e) => { setButtonUrl(e.target.value); setSaved(false) }}
          />
        </div>
        <HomepageImageField label="Фонове зображення" value={image} folder="homepage-hero" onChange={(v) => { setImage(v); setSaved(false) }} />

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {saved && !error ? <p className="text-sm text-foreground">Збережено.</p> : null}

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Зберегти банер
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
