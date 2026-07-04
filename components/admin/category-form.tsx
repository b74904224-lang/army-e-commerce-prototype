"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  adminCreateCategory,
  adminUpdateCategory,
  type AdminCategory,
  type AdminCategoryInput,
} from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ImageUploadButton } from "./image-upload-button"
import { SeoFields, seoToPayload, seoFromRecord, type SeoValues } from "./seo-fields"
import { ImageOff, X } from "lucide-react"

interface CategoryFormProps {
  /** When present the form is in edit mode; otherwise it creates a new category. */
  category?: AdminCategory
}

/** Auto-generates a URL-safe slug from a title (used only when creating). */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function CategoryForm({ category }: CategoryFormProps) {
  const router = useRouter()
  const isEdit = Boolean(category)

  const [slug, setSlug] = useState(category?.slug ?? "")
  const [slugTouched, setSlugTouched] = useState(isEdit)
  const [titleUa, setTitleUa] = useState(category?.titleUa ?? "")
  const [titleRu, setTitleRu] = useState(category?.titleRu ?? "")
  const [titleEn, setTitleEn] = useState(category?.titleEn ?? "")
  const [descriptionUa, setDescriptionUa] = useState(category?.descriptionUa ?? "")
  const [descriptionRu, setDescriptionRu] = useState(category?.descriptionRu ?? "")
  const [descriptionEn, setDescriptionEn] = useState(category?.descriptionEn ?? "")
  const [image, setImage] = useState<string | null>(category?.image ?? null)
  const [isActive, setIsActive] = useState(category?.isActive ?? true)
  const [sortOrder, setSortOrder] = useState(String(category?.sortOrder ?? 0))
  const [seo, setSeo] = useState<SeoValues>(seoFromRecord(category ?? {}))

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Keep the slug in sync with the UA title until the user edits it themselves.
  function handleTitleUaChange(value: string) {
    setTitleUa(value)
    if (!isEdit && !slugTouched) setSlug(slugify(value))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!slug.trim() || !titleUa.trim() || !titleRu.trim() || !titleEn.trim()) {
      setError("Заповніть слаг та назви всіма трьома мовами.")
      return
    }

    const payload: AdminCategoryInput = {
      slug: slug.trim(),
      titleUa: titleUa.trim(),
      titleRu: titleRu.trim(),
      titleEn: titleEn.trim(),
      descriptionUa: descriptionUa.trim(),
      descriptionRu: descriptionRu.trim(),
      descriptionEn: descriptionEn.trim(),
      image: image,
      isActive,
      sortOrder: Number.parseInt(sortOrder, 10) || 0,
      ...seoToPayload(seo),
    }

    setSaving(true)
    try {
      if (isEdit && category) {
        await adminUpdateCategory(category.id, payload)
      } else {
        await adminCreateCategory(payload)
      }
      router.push("/admin/categories")
      router.refresh()
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(err.message || "Такий слаг вже використовується.")
      } else {
        setError(err instanceof Error ? err.message : "Не вдалося зберегти категорію.")
      }
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {isEdit ? "Редагувати категорію" : "Нова категорія"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isEdit
              ? "Змінюйте назви, опис, фото та видимість категорії."
              : "Створіть нову категорію каталогу."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" className="bg-transparent">
            <Link href="/admin/categories">Скасувати</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Збереження…" : isEdit ? "Зберегти" : "Створити"}
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Основне</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slug">Слаг (URL) *</Label>
              <Input
                id="slug"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value)
                  setSlugTouched(true)
                }}
                placeholder="roll-mats"
                className="font-mono"
                required
              />
              <p className="text-xs text-muted-foreground">
                Латиниця, цифри та дефіси. Використовується в адресі: /catalog/{slug || "slug"}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sortOrder">Порядок сортування</Label>
              <Input
                id="sortOrder"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-muted-foreground">Менше число — вище у списку.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="titleUa">Назва (UA) *</Label>
              <Input id="titleUa" value={titleUa} onChange={(e) => handleTitleUaChange(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="titleRu">Назва (RU) *</Label>
              <Input id="titleRu" value={titleRu} onChange={(e) => setTitleRu(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="titleEn">Назва (EN) *</Label>
              <Input id="titleEn" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-border px-4 py-3">
            <div>
              <Label htmlFor="isActive" className="cursor-pointer">
                Показувати в каталозі
              </Label>
              <p className="text-xs text-muted-foreground">
                Приховані категорії не відображаються на сайті, але товари залишаються в базі.
              </p>
            </div>
            <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Опис</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descriptionUa">Опис (UA)</Label>
            <Textarea id="descriptionUa" value={descriptionUa} onChange={(e) => setDescriptionUa(e.target.value)} rows={4} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descriptionRu">Опис (RU)</Label>
            <Textarea id="descriptionRu" value={descriptionRu} onChange={(e) => setDescriptionRu(e.target.value)} rows={4} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descriptionEn">Опис (EN)</Label>
            <Textarea id="descriptionEn" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} rows={4} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Зображення категорії</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {image ? (
            <div className="relative h-40 w-full max-w-sm overflow-hidden rounded-md border border-border bg-muted">
              <Image src={image || "/placeholder.svg"} alt="Прев'ю категорії" fill sizes="384px" className="object-cover" />
              <button
                type="button"
                onClick={() => setImage(null)}
                className="absolute right-2 top-2 rounded-full bg-background/80 p-1 text-foreground shadow-sm hover:bg-background"
                aria-label="Прибрати зображення"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex h-40 w-full max-w-sm items-center justify-center rounded-md border border-dashed border-border bg-muted text-muted-foreground">
              <ImageOff className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <ImageUploadButton
            slug={slug || "categories"}
            onUploaded={(urls) => {
              if (urls[0]) setImage(urls[0])
            }}
            label={image ? "Замінити фото" : "Завантажити фото"}
          />
        </CardContent>
      </Card>

      <SeoFields value={seo} onChange={setSeo} idPrefix="category-seo" />

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline" className="bg-transparent">
          <Link href="/admin/categories">Скасувати</Link>
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Збереження…" : isEdit ? "Зберегти" : "Створити"}
        </Button>
      </div>
    </form>
  )
}
