"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  type AdminProductDetail,
  type AdminProductInput,
} from "@/lib/admin-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type PriceMode = "REQUEST" | "FIXED"

interface ProductFormProps {
  /** When provided, the form edits this product; otherwise it creates a new one. */
  product?: AdminProductDetail
}

/** Serializes an unknown JSON value to a pretty string for a textarea. */
function toJsonText(value: unknown, fallback: string): string {
  if (value === undefined || value === null) return fallback
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return fallback
  }
}

/** Joins a string array into one-per-line text; tolerates non-array input. */
function toLines(value: unknown): string {
  return Array.isArray(value) ? value.filter((v) => typeof v === "string").join("\n") : ""
}

export function ProductForm({ product }: ProductFormProps) {
  const router = useRouter()
  const isEdit = Boolean(product)

  // Plain text fields.
  const [titleUa, setTitleUa] = useState(product?.titleUa ?? "")
  const [titleRu, setTitleRu] = useState(product?.titleRu ?? "")
  const [titleEn, setTitleEn] = useState(product?.titleEn ?? "")
  const [slug, setSlug] = useState(product?.slug ?? "")
  const [category, setCategory] = useState(product?.category ?? "")
  const [subcategory, setSubcategory] = useState(product?.subcategory ?? "")
  const [isActive, setIsActive] = useState(product?.isActive ?? true)
  const [sortOrder, setSortOrder] = useState(String(product?.sortOrder ?? 0))

  const [descriptionUa, setDescriptionUa] = useState(product?.descriptionUa ?? "")
  const [descriptionRu, setDescriptionRu] = useState(product?.descriptionRu ?? "")
  const [descriptionEn, setDescriptionEn] = useState(product?.descriptionEn ?? "")

  const [priceMode, setPriceMode] = useState<PriceMode>(product?.priceMode ?? "REQUEST")
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : "")
  const [currency, setCurrency] = useState(product?.currency ?? "UAH")

  const [mainImage, setMainImage] = useState(product?.mainImage ?? "")
  // Images entered one URL per line for convenience.
  const [imagesText, setImagesText] = useState(toLines(product?.images))
  // JSON fields kept as raw text so a parse error never wipes user input.
  const [variantOptionsText, setVariantOptionsText] = useState(toJsonText(product?.variantOptions, "[]"))
  const [variantImagesText, setVariantImagesText] = useState(toJsonText(product?.variantImages, "{}"))
  const [specsText, setSpecsText] = useState(toJsonText(product?.specs, "{}"))

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function handleHardDelete() {
    if (!product) return
    if (!window.confirm(`Видалити товар "${product.titleUa}" НАЗАВЖДИ?\n\nЦе повністю прибере його з бази даних без можливості відновлення.`)) {
      return
    }
    if (!window.confirm("Ви впевнені? Дію не можна скасувати.")) return
    setDeleting(true)
    setError(null)
    try {
      await adminDeleteProduct(product.id, { hard: true })
      router.push("/admin/products")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося видалити товар.")
      setDeleting(false)
    }
  }

  function parseJsonField(label: string, text: string, expect: "array" | "object"): unknown {
    const trimmed = text.trim()
    if (!trimmed) return expect === "array" ? [] : {}
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      throw new Error(`Поле "${label}" містить некоректний JSON.`)
    }
    if (expect === "array" && !Array.isArray(parsed)) {
      throw new Error(`Поле "${label}" має бути JSON-масивом.`)
    }
    if (expect === "object" && (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))) {
      throw new Error(`Поле "${label}" має бути JSON-об'єктом.`)
    }
    return parsed
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    // Required-field validation.
    if (!slug.trim()) {
      setError("Слаг обов'язковий.")
      return
    }
    if (!titleUa.trim()) {
      setError("Назва українською (titleUa) обов'язкова.")
      return
    }
    if (!category.trim()) {
      setError("Категорія обов'язкова.")
      return
    }

    // Numeric guards — never send NaN.
    const sortOrderNum = Number.parseInt(sortOrder, 10)
    if (Number.isNaN(sortOrderNum)) {
      setError("Порядок сортування має бути цілим числом.")
      return
    }

    let priceValue: number | null = null
    if (priceMode === "FIXED") {
      const parsed = Number.parseFloat(price)
      if (Number.isNaN(parsed) || parsed <= 0) {
        setError('Для режиму "Фіксована ціна" вкажіть коректну ціну більше 0.')
        return
      }
      priceValue = parsed
    }

    // JSON fields.
    let images: string[]
    let variantOptions: unknown
    let variantImages: unknown
    let specs: unknown
    try {
      images = imagesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
      variantOptions = parseJsonField("Варіанти (variantOptions)", variantOptionsText, "array")
      variantImages = parseJsonField("Фото варіантів (variantImages)", variantImagesText, "object")
      specs = parseJsonField("Характеристики (specs)", specsText, "object")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Некоректні дані JSON.")
      return
    }

    const payload: AdminProductInput = {
      slug: slug.trim(),
      titleUa: titleUa.trim(),
      titleRu: titleRu.trim() || titleUa.trim(),
      titleEn: titleEn.trim() || titleUa.trim(),
      descriptionUa,
      descriptionRu,
      descriptionEn,
      category: category.trim(),
      subcategory: subcategory.trim() || null,
      priceMode,
      price: priceValue,
      currency: currency.trim() || "UAH",
      mainImage: mainImage.trim() || null,
      images,
      variantOptions,
      variantImages,
      specs,
      isActive,
      sortOrder: sortOrderNum,
    }

    setSaving(true)
    try {
      if (isEdit && product) {
        await adminUpdateProduct(product.id, payload)
        setSuccess("Зміни збережено.")
      } else {
        const created = await adminCreateProduct(payload)
        setSuccess("Товар створено.")
        router.push(`/admin/products/${created.id}`)
        return
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося зберегти товар.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="rounded-md bg-primary/10 px-4 py-3 text-sm text-primary" role="status">
          {success}
        </p>
      ) : null}

      {/* Basic */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Основне</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="titleUa">Назва (UA) *</Label>
            <Input id="titleUa" value={titleUa} onChange={(e) => setTitleUa(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="titleRu">Назва (RU)</Label>
            <Input id="titleRu" value={titleRu} onChange={(e) => setTitleRu(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="titleEn">Назва (EN)</Label>
            <Input id="titleEn" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slug">Слаг (slug) *</Label>
            <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category">Категорія *</Label>
            <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="subcategory">Підкатегорія</Label>
            <Input id="subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="sortOrder">Порядок сортування</Label>
            <Input
              id="sortOrder"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 pt-6">
            <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
            <Label htmlFor="isActive">Активний (показувати на сайті)</Label>
          </div>
        </CardContent>
      </Card>

      {/* Price */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ціна</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="priceMode">Режим ціни</Label>
            <Select value={priceMode} onValueChange={(v) => setPriceMode(v as PriceMode)}>
              <SelectTrigger id="priceMode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="REQUEST">Ціна за запитом</SelectItem>
                <SelectItem value="FIXED">Фіксована ціна</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="price">Ціна</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={priceMode === "REQUEST"}
              placeholder={priceMode === "REQUEST" ? "—" : "0.00"}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="currency">Валюта</Label>
            <Input id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          {priceMode === "REQUEST" ? (
            <p className="text-xs text-muted-foreground md:col-span-3">
              У режимі &quot;Ціна за запитом&quot; на сайті показується напис &quot;Ціна за запитом&quot;, а не 0 грн.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Descriptions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Опис</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="descriptionUa">Опис (UA)</Label>
            <Textarea id="descriptionUa" rows={4} value={descriptionUa} onChange={(e) => setDescriptionUa(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="descriptionRu">Опис (RU)</Label>
            <Textarea id="descriptionRu" rows={4} value={descriptionRu} onChange={(e) => setDescriptionRu(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="descriptionEn">Опис (EN)</Label>
            <Textarea id="descriptionEn" rows={4} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Media */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Фото</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="mainImage">Головне фото (URL)</Label>
            <Input id="mainImage" value={mainImage} onChange={(e) => setMainImage(e.target.value)} placeholder="/images/..." />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="images">Галерея (по одному URL на рядок)</Label>
            <Textarea
              id="images"
              rows={4}
              value={imagesText}
              onChange={(e) => setImagesText(e.target.value)}
              placeholder={"/images/product-1.png\n/images/product-2.png"}
              className="font-mono text-xs"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="variantImages">Фото варіантів (JSON-об&apos;єкт)</Label>
            <Textarea
              id="variantImages"
              rows={5}
              value={variantImagesText}
              onChange={(e) => setVariantImagesText(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {/* Variants + specs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Варіанти та характеристики</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="variantOptions">Варіанти (JSON-масив)</Label>
            <Textarea
              id="variantOptions"
              rows={6}
              value={variantOptionsText}
              onChange={(e) => setVariantOptionsText(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="specs">Характеристики (JSON-об&apos;єкт)</Label>
            <Textarea
              id="specs"
              rows={6}
              value={specsText}
              onChange={(e) => setSpecsText(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Збереження…" : isEdit ? "Зберегти зміни" : "Створити товар"}
        </Button>
        <Button type="button" variant="outline" className="bg-transparent" onClick={() => router.push("/admin/products")}>
          Скасувати
        </Button>
      </div>

      {isEdit ? (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Небезпечна зона</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Щоб просто прибрати товар із каталогу, скористайтеся кнопкою &quot;Сховати&quot; у списку — його можна буде
              повернути. Видалення назавжди прибирає товар із бази без відновлення.
            </p>
            <Button
              type="button"
              variant="destructive"
              className="w-fit"
              disabled={deleting}
              onClick={handleHardDelete}
            >
              {deleting ? "Видалення…" : "Видалити назавжди"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </form>
  )
}
