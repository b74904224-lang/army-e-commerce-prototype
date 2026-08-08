"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminFetcher,
  type AdminCategory,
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
import { ImageUploadButton } from "./image-upload-button"
import { ImageGrid } from "./image-grid"
import { SpecsEditor, type SpecRow } from "./specs-editor"
import { VariantOptionsEditor, type VariantGroup } from "./variant-options-editor"
import { VariantImagesEditor } from "./variant-images-editor"
import { VariantPricesEditor } from "./variant-prices-editor"
import {
  variantPricesFromJson,
  variantPricesToJson,
  validateVariantPriceRows,
  type VariantPricesFormState,
} from "@/lib/variant-prices-model"
import { AdvancedJsonEditor } from "./advanced-json-editor"
import { SeoFields, type SeoValues, seoToPayload } from "./seo-fields"

type PriceMode = "REQUEST" | "FIXED"

interface ProductFormProps {
  /** When provided, the form edits this product; otherwise it creates a new one. */
  product?: AdminProductDetail
}

/* -------------------------------------------------------------------------- */
/* Mapping helpers: DB JSON <-> friendly editor state                          */
/* -------------------------------------------------------------------------- */

function asStrRecord(value: unknown): Record<string, string> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === "string") out[k] = v
    }
    return out
  }
  return {}
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []
}

/** specs { ua/ru/en: Record<name,value> } -> aligned rows (zipped by index). */
function specsToRows(value: unknown): SpecRow[] {
  const v = (value ?? {}) as Record<string, unknown>
  const ua = Object.entries(asStrRecord(v.ua))
  const ru = Object.entries(asStrRecord(v.ru))
  const en = Object.entries(asStrRecord(v.en))
  const len = Math.max(ua.length, ru.length, en.length)
  const rows: SpecRow[] = []
  for (let i = 0; i < len; i++) {
    rows.push({
      nameUa: ua[i]?.[0] ?? "",
      valueUa: ua[i]?.[1] ?? "",
      nameRu: ru[i]?.[0] ?? "",
      valueRu: ru[i]?.[1] ?? "",
      nameEn: en[i]?.[0] ?? "",
      valueEn: en[i]?.[1] ?? "",
    })
  }
  return rows
}

/** rows -> specs { ua/ru/en } keyed by name (empty names skipped). */
function rowsToSpecs(rows: SpecRow[]): { ua: Record<string, string>; ru: Record<string, string>; en: Record<string, string> } {
  const ua: Record<string, string> = {}
  const ru: Record<string, string> = {}
  const en: Record<string, string> = {}
  for (const r of rows) {
    if (r.nameUa.trim()) ua[r.nameUa.trim()] = r.valueUa
    if (r.nameRu.trim()) ru[r.nameRu.trim()] = r.valueRu
    if (r.nameEn.trim()) en[r.nameEn.trim()] = r.valueEn
  }
  return { ua, ru, en }
}

/** variantOptions JSON -> VariantGroup[] (tolerant of missing fields). */
function toGroups(value: unknown): VariantGroup[] {
  if (!Array.isArray(value)) return []
  return value.map((g) => {
    const group = (g ?? {}) as Record<string, unknown>
    const options = Array.isArray(group.options) ? group.options : []
    return {
      id: String(group.id ?? ""),
      labelUa: String(group.labelUa ?? ""),
      labelRu: String(group.labelRu ?? ""),
      labelEn: String(group.labelEn ?? ""),
      options: options.map((o) => {
        const opt = (o ?? {}) as Record<string, unknown>
        return {
          id: String(opt.id ?? ""),
          labelUa: String(opt.labelUa ?? ""),
          labelRu: String(opt.labelRu ?? ""),
          labelEn: String(opt.labelEn ?? ""),
        }
      }),
    }
  })
}

/** VariantGroup[] -> clean JSON (drops groups/options with empty ids). */
function groupsToJson(groups: VariantGroup[]): VariantGroup[] {
  return groups
    .map((g) => ({ ...g, id: g.id.trim(), options: g.options.filter((o) => o.id.trim()) }))
    .filter((g) => g.id && g.options.length > 0)
}

function toVariantImages(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const out: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const arr = asStringArray(v)
    if (arr.length > 0) out[k] = arr
  }
  return out
}

export function ProductForm({ product }: ProductFormProps) {
  const router = useRouter()
  const isEdit = Boolean(product)

  // Category options for the dropdown. If the API/DB is unavailable the list is
  // simply empty and we fall back to a plain text input below, so the form keeps
  // working in every environment.
  const { data: categoriesData } = useSWR<{ categories: AdminCategory[] }>(
    "/api/admin/categories",
    adminFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  const categoryOptions = categoriesData?.categories ?? []

  // Plain text fields.
  const [titleUa, setTitleUa] = useState(product?.titleUa ?? "")
  const [titleRu, setTitleRu] = useState(product?.titleRu ?? "")
  const [titleEn, setTitleEn] = useState(product?.titleEn ?? "")
  const [slug, setSlug] = useState(product?.slug ?? "")
  const [category, setCategory] = useState(product?.category ?? "")
  const [subcategory, setSubcategory] = useState(product?.subcategory ?? "")
  const [isActive, setIsActive] = useState(product?.isActive ?? true)
  const [sortOrder, setSortOrder] = useState(String(product?.sortOrder ?? 0))

  // New arrivals.
  const [isNew, setIsNew] = useState(product?.isNew ?? false)
  const [newSortOrder, setNewSortOrder] = useState(String(product?.newSortOrder ?? 0))

  // SEO overrides (empty => storefront falls back to title/description).
  const [seo, setSeo] = useState<SeoValues>({
    metaTitleUa: product?.metaTitleUa ?? "",
    metaTitleRu: product?.metaTitleRu ?? "",
    metaTitleEn: product?.metaTitleEn ?? "",
    metaDescriptionUa: product?.metaDescriptionUa ?? "",
    metaDescriptionRu: product?.metaDescriptionRu ?? "",
    metaDescriptionEn: product?.metaDescriptionEn ?? "",
  })

  const [descriptionUa, setDescriptionUa] = useState(product?.descriptionUa ?? "")
  const [descriptionRu, setDescriptionRu] = useState(product?.descriptionRu ?? "")
  const [descriptionEn, setDescriptionEn] = useState(product?.descriptionEn ?? "")

  const [priceMode, setPriceMode] = useState<PriceMode>(product?.priceMode ?? "REQUEST")
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : "")
  const [currency, setCurrency] = useState(product?.currency ?? "UAH")

  // Media (managed via upload + grid; never typed by hand).
  const [mainImage, setMainImage] = useState(product?.mainImage ?? "")
  const [images, setImages] = useState<string[]>(asStringArray(product?.images))

  // Friendly editor state.
  const [groups, setGroups] = useState<VariantGroup[]>(toGroups(product?.variantOptions))
  const [variantImages, setVariantImages] = useState<Record<string, string[]>>(
    toVariantImages(product?.variantImages),
  )
  // Per-variant prices. The row MODE is explicit editor state (never derived
  // from the value), sent back explicitly on every save; stale keys of removed
  // variants are dropped by variantPricesToJson at save time.
  const [variantPrices, setVariantPrices] = useState<VariantPricesFormState>(
    variantPricesFromJson(product?.variantPrices),
  )
  const [invalidPriceKeys, setInvalidPriceKeys] = useState<Set<string>>(new Set())
  const [specRows, setSpecRows] = useState<SpecRow[]>(specsToRows(product?.specs))

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function moveInArray<T>(arr: T[], index: number, delta: number): T[] {
    const target = index + delta
    if (target < 0 || target >= arr.length) return arr
    const next = [...arr]
    ;[next[index], next[target]] = [next[target], next[index]]
    return next
  }

  function handleGalleryUploaded(urls: string[]) {
    setImages((prev) => {
      const next = [...prev, ...urls.filter((u) => !prev.includes(u))]
      // Auto-set main image if none chosen yet.
      if (!mainImage && next.length > 0) setMainImage(next[0])
      return next
    })
  }

  async function handleHardDelete() {
    if (!product) return
    if (
      !window.confirm(
        `Видалити товар "${product.titleUa}" НАЗАВЖДИ?\n\nЦе повністю прибере його з бази даних без можливості відновлення.`,
      )
    ) {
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

    // Variant price rows in "Фіксована ціна" mode must carry a price > 0 —
    // otherwise saving is blocked (0 is reserved for explicit "За запитом").
    const priceRowErrors = validateVariantPriceRows(variantPrices, groups)
    if (priceRowErrors.length > 0) {
      setInvalidPriceKeys(new Set(priceRowErrors.map((e) => `${e.section}:${e.key}`)))
      setError(
        'У блоці "Ціни варіантів" є рядки в режимі "Фіксована ціна" без коректної ціни (> 0). Вкажіть ціну або змініть режим рядка.',
      )
      return
    }
    setInvalidPriceKeys(new Set())

    // Only keep variant images whose option id still exists among the groups.
    const validOptionIds = new Set(groups.flatMap((g) => g.options.map((o) => o.id.trim())).filter(Boolean))
    const cleanVariantImages: Record<string, string[]> = {}
    for (const [optionId, urls] of Object.entries(variantImages)) {
      if (validOptionIds.has(optionId) && urls.length > 0) cleanVariantImages[optionId] = urls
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
      mainImage: mainImage.trim() || (images[0] ?? null),
      images,
      variantOptions: groupsToJson(groups),
      variantImages: cleanVariantImages,
      variantPrices: variantPricesToJson(variantPrices, groups),
      specs: rowsToSpecs(specRows),
      isActive,
      sortOrder: sortOrderNum,
      isNew,
      newSortOrder: Number.isNaN(Number.parseInt(newSortOrder, 10)) ? 0 : Number.parseInt(newSortOrder, 10),
      ...seoToPayload(seo),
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
            <p className="text-xs text-muted-foreground">
              Латиниця, використовується в адресі товару. Задайте його до завантаження фото.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="category">Категорія *</Label>
            {categoryOptions.length > 0 ? (
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="Оберіть категорію" />
                </SelectTrigger>
                <SelectContent>
                  {/* Preserve a legacy/unknown slug so it is never silently lost. */}
                  {category && !categoryOptions.some((c) => c.slug === category) ? (
                    <SelectItem value={category}>{category} (поточна)</SelectItem>
                  ) : null}
                  {categoryOptions.map((c) => (
                    <SelectItem key={c.id} value={c.slug}>
                      {c.titleUa}
                      {c.isActive ? "" : " (прихована)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input id="category" value={category} onChange={(e) => setCategory(e.target.value)} required />
            )}
            <p className="text-xs text-muted-foreground">
              Керуйте списком у розділі{" "}
              <a href="/admin/categories" className="underline hover:text-foreground">
                Категорії
              </a>
              .
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="subcategory">Підкатегорія</Label>
            <Input id="subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="sortOrder">Порядок со��тування</Label>
            <Input id="sortOrder" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
          <div className="flex items-center gap-3 pt-6">
            <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
            <Label htmlFor="isActive">Активний (показувати на сайті)</Label>
          </div>
        </CardContent>
      </Card>

      {/* New arrivals */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Новинки</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="flex items-center gap-3">
            <Switch id="isNew" checked={isNew} onCheckedChange={setIsNew} />
            <Label htmlFor="isNew">Показувати в блоці «Новинки»</Label>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="newSortOrder">Порядок у «Новинках»</Label>
            <Input
              id="newSortOrder"
              type="number"
              value={newSortOrder}
              onChange={(e) => setNewSortOrder(e.target.value)}
              disabled={!isNew}
            />
            <p className="text-xs text-muted-foreground">
              Менше число — вище позиція. Порядок також можна змінювати у розділі{" "}
              <a href="/admin/new-arrivals" className="underline hover:text-foreground">
                Новинки
              </a>
              .
            </p>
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

      {/* SEO */}
      <SeoFields value={seo} onChange={setSeo} idPrefix="product-seo" />

      {/* Media */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Фото товару</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ImageUploadButton
            slug={slug}
            multiple
            label="Завантажити фото"
            onUploaded={handleGalleryUploaded}
          />
          <p className="text-xs text-muted-foreground">
            Позначте головне фото зірочкою — воно показується у каталозі. Порядок фото можна змінювати стрілками.
          </p>
          <ImageGrid
            images={images}
            mainImage={mainImage}
            onSetMain={(url) => setMainImage(url)}
            onRemove={(index) =>
              setImages((prev) => {
                const removed = prev[index]
                const next = prev.filter((_, i) => i !== index)
                if (removed === mainImage) setMainImage(next[0] ?? "")
                return next
              })
            }
            onMove={(index, delta) => setImages((prev) => moveInArray(prev, index, delta))}
          />
        </CardContent>
      </Card>

      {/* Variants */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Варіанти</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Додайте групи варіантів (напр. «Колір», «Товщина»), якщо товар має вибір. Кожне значення має короткий ID —
            саме за ним прив&apos;язуються фото варіантів нижче.
          </p>
          <VariantOptionsEditor groups={groups} onChange={setGroups} />
          <AdvancedJsonEditor
            expect="array"
            compute={() => JSON.stringify(groupsToJson(groups), null, 2)}
            onApply={(parsed) => setGroups(toGroups(parsed))}
          />
        </CardContent>
      </Card>

      {/* Variant prices */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ціни варіантів</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Окремі ціни для варіантів товару (напр. 12 мм і 15 мм із різною ціною). Якщо жоден рядок не
            заданий — діє звичайна базова ціна вище. Покупець бачить ціну обраного варіанта одразу, без
            перезавантаження сторінки.
          </p>
          <VariantPricesEditor
            groups={groups}
            value={variantPrices}
            onChange={setVariantPrices}
            currency={currency.trim() || "UAH"}
            invalidKeys={invalidPriceKeys}
          />
        </CardContent>
      </Card>

      {/* Variant images */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Фото варіантів</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-xs text-muted-foreground">
            Завантажте фото для конкретних варіантів (напр. фото саме чорного кольору). Коли покупець обере цей варіант,
            галерея покаже ці фото.
          </p>
          <VariantImagesEditor groups={groups} value={variantImages} onChange={setVariantImages} slug={slug} />
          <AdvancedJsonEditor
            expect="object"
            compute={() => JSON.stringify(variantImages, null, 2)}
            onApply={(parsed) => setVariantImages(toVariantImages(parsed))}
          />
        </CardContent>
      </Card>

      {/* Specs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Характеристики</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <SpecsEditor rows={specRows} onChange={setSpecRows} />
          <AdvancedJsonEditor
            expect="object"
            compute={() => JSON.stringify(rowsToSpecs(specRows), null, 2)}
            onApply={(parsed) => setSpecRows(specsToRows(parsed))}
          />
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
            <Button type="button" variant="destructive" className="w-fit" disabled={deleting} onClick={handleHardDelete}>
              {deleting ? "Видалення…" : "Видалити назавжди"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </form>
  )
}
