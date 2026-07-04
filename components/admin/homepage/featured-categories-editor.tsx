"use client"

import { useState } from "react"
import useSWR from "swr"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Loader2, Save, Trash2, Plus } from "lucide-react"
import {
  adminFetcher,
  adminCreateHomepageSection,
  adminUpdateHomepageSection,
  adminDeleteHomepageSection,
  type AdminHomepageSection,
  type AdminCategory,
} from "@/lib/admin-api"
import { HomepageImageField } from "./homepage-image-field"

function FeaturedRow({
  section,
  categoryName,
  onChanged,
}: {
  section: AdminHomepageSection
  categoryName: string
  onChanged: () => void
}) {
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
        image: image || null,
        isActive,
        sortOrder: Number.parseInt(sortOrder, 10) || 0,
      })
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти категорію.")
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
      setError(e instanceof Error ? e.message : "Не вдалося прибрати категорію.")
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-foreground">{categoryName}</p>
          <p className="text-xs text-muted-foreground">{section.key}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`fc-order-${section.id}`} className="text-xs text-muted-foreground">
              Порядок
            </Label>
            <Input
              id={`fc-order-${section.id}`}
              type="number"
              value={sortOrder}
              className="w-20"
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id={`fc-active-${section.id}`} checked={isActive} onCheckedChange={setIsActive} />
            <Label htmlFor={`fc-active-${section.id}`} className="text-sm text-muted-foreground">
              Показувати
            </Label>
          </div>
        </div>
      </div>

      <HomepageImageField label="Зображення (перевизначає стандартне)" value={image} folder="homepage-categories" onChange={setImage} />

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="sm" className="gap-1 text-destructive" onClick={handleDelete} disabled={busy}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Прибрати
        </Button>
        <Button type="button" size="sm" onClick={handleSave} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Зберегти
        </Button>
      </div>
    </div>
  )
}

export function FeaturedCategoriesEditor({
  featuredCategories,
  onReload,
}: {
  featuredCategories: AdminHomepageSection[]
  onReload: () => void
}) {
  const { data } = useSWR<{ categories: AdminCategory[] }>("/api/admin/categories", adminFetcher, {
    revalidateOnFocus: false,
  })
  const allCategories = data?.categories ?? []
  const featuredSlugs = new Set(featuredCategories.map((f) => f.key))
  const available = allCategories.filter((c) => !featuredSlugs.has(c.slug))

  const nameBySlug = new Map(allCategories.map((c) => [c.slug, c.titleUa]))

  const [selected, setSelected] = useState("")
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAdd() {
    if (!selected) return
    setAdding(true)
    setError(null)
    try {
      await adminCreateHomepageSection({
        type: "FEATURED_CATEGORY",
        key: selected,
        sortOrder: featuredCategories.length,
      })
      setSelected("")
      onReload()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося додати категорію.")
    } finally {
      setAdding(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Вибрані категорії</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          Якщо список порожній — на головній показуються всі категорії. Додайте категорії, щоб показувати лише їх у заданому порядку.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-muted-foreground">Додати категорію</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder={available.length ? "Оберіть категорію" : "Усі категорії вже додані"} />
              </SelectTrigger>
              <SelectContent>
                {available.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.titleUa}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" size="sm" className="gap-1" onClick={handleAdd} disabled={adding || !selected}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Додати
          </Button>
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        {featuredCategories.length === 0 ? (
          <p className="text-sm text-muted-foreground">Немає вибраних категорій — показуються всі.</p>
        ) : (
          featuredCategories.map((f, i) => (
            <div key={f.id}>
              {i > 0 ? <Separator className="mb-4" /> : null}
              <FeaturedRow section={f} categoryName={nameBySlug.get(f.key) ?? f.key} onChanged={onReload} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
