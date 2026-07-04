"use client"

import useSWR from "swr"
import { useMemo, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  adminFetcher,
  adminRequest,
  adminDeleteProduct,
  adminBulkMoveCategory,
  adminBulkMoveSelected,
  adminBulkNewArrivals,
  type AdminProduct,
  type AdminCategory,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Trash2, Pencil, Plus, ImageOff, ArrowRightLeft, Sparkles, Search } from "lucide-react"

function categoryLabel(categories: AdminCategory[], slug: string): string {
  return categories.find((c) => c.slug === slug)?.titleUa ?? slug
}

function formatPriceCell(product: AdminProduct): string {
  if (product.priceMode === "FIXED" && product.price && product.price > 0) {
    return `${product.price.toLocaleString("uk-UA")} ${product.currency}`
  }
  return "Ціна за запитом"
}

type StatusFilter = "all" | "active" | "hidden"
type NewFilter = "all" | "new" | "regular"

export default function AdminProductsPage() {
  const { data, error, isLoading, mutate } = useSWR<{ products: AdminProduct[] }>(
    "/api/admin/products",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const { data: categoriesData } = useSWR<{ categories: AdminCategory[] }>(
    "/api/admin/categories",
    adminFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  )
  const categories = categoriesData?.categories ?? []
  const [busyId, setBusyId] = useState<string | null>(null)

  // Filters.
  const [query, setQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [newFilter, setNewFilter] = useState<NewFilter>("all")

  // Selection + bulk actions on selected rows.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkResult, setBulkResult] = useState<string | null>(null)
  const [bulkMoveTarget, setBulkMoveTarget] = useState("")

  // Bulk move by category (all products of a category).
  const [moveFrom, setMoveFrom] = useState("")
  const [moveTo, setMoveTo] = useState("")
  const [moving, setMoving] = useState(false)
  const [moveResult, setMoveResult] = useState<string | null>(null)

  const products = data?.products ?? []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false
      if (statusFilter === "active" && !p.isActive) return false
      if (statusFilter === "hidden" && p.isActive) return false
      if (newFilter === "new" && !p.isNew) return false
      if (newFilter === "regular" && p.isNew) return false
      if (q) {
        const haystack = `${p.titleUa} ${p.titleRu} ${p.titleEn} ${p.slug}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [products, query, categoryFilter, statusFilter, newFilter])

  const allVisibleSelected = filtered.length > 0 && filtered.every((p) => selected.has(p.id))
  const someVisibleSelected = filtered.some((p) => selected.has(p.id))

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) {
        filtered.forEach((p) => next.delete(p.id))
      } else {
        filtered.forEach((p) => next.add(p.id))
      }
      return next
    })
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectedIds = useMemo(() => Array.from(selected), [selected])

  async function runBulk(fn: () => Promise<string>) {
    setBulkBusy(true)
    setBulkResult(null)
    try {
      const msg = await fn()
      setBulkResult(msg)
      setSelected(new Set())
      await mutate()
    } catch {
      setBulkResult("Не вдалося виконати дію.")
    } finally {
      setBulkBusy(false)
    }
  }

  async function handleBulkMove() {
    if (!moveFrom || !moveTo || moveFrom === moveTo) return
    setMoving(true)
    setMoveResult(null)
    try {
      const moved = await adminBulkMoveCategory(moveFrom, moveTo)
      setMoveResult(`Перенесено товарів: ${moved}.`)
      setMoveFrom("")
      setMoveTo("")
      await mutate()
    } catch {
      setMoveResult("Не вдалося перенести товари.")
    } finally {
      setMoving(false)
    }
  }

  async function toggleActive(product: AdminProduct) {
    setBusyId(product.id)
    try {
      await adminRequest(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: { isActive: !product.isActive },
      })
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  async function toggleNew(product: AdminProduct) {
    setBusyId(product.id)
    try {
      await adminRequest(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: { isNew: !product.isNew },
      })
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  async function remove(product: AdminProduct) {
    if (
      !window.confirm(
        `Видалити товар "${product.titleUa}"?\n\nВін стане прихованим і зникне з каталогу. Це можна скасувати кнопкою "Показати".`,
      )
    ) {
      return
    }
    setBusyId(product.id)
    try {
      await adminDeleteProduct(product.id)
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Товари</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Керування каталогом. Дані зберігаються у базі даних.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Додати товар
          </Link>
        </Button>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити товари. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}

      {categories.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Масове перенесення категорії</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Перенести всі товари з однієї категорії до іншої.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">З категорії</span>
                <Select value={moveFrom} onValueChange={setMoveFrom}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder="Оберіть категорію" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.slug}>
                        {c.titleUa} ({c.productCount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRightLeft className="mb-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">До категорії</span>
                <Select value={moveTo} onValueChange={setMoveTo}>
                  <SelectTrigger className="w-56">
                    <SelectValue placeholder="Оберіть категорію" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories
                      .filter((c) => c.slug !== moveFrom)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.slug}>
                          {c.titleUa}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                disabled={!moveFrom || !moveTo || moveFrom === moveTo || moving}
                onClick={handleBulkMove}
              >
                {moving ? "Перенесення…" : "Перенести"}
              </Button>
            </div>
            {moveResult ? <p className="text-sm text-muted-foreground">{moveResult}</p> : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div className="flex flex-1 flex-col gap-1.5 min-w-56">
            <span className="text-xs font-medium text-muted-foreground">Пошук</span>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Назва або слаг…"
                className="pl-8"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Категорія</span>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Усі категорії</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.slug}>
                    {c.titleUa}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Статус</span>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Усі</SelectItem>
                <SelectItem value="active">Активні</SelectItem>
                <SelectItem value="hidden">Приховані</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Новинки</span>
            <Select value={newFilter} onValueChange={(v) => setNewFilter(v as NewFilter)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Усі</SelectItem>
                <SelectItem value="new">Тільки новинки</SelectItem>
                <SelectItem value="regular">Без новинок</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Bulk actions on selected rows */}
      {selectedIds.length > 0 ? (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 pt-6">
            <span className="text-sm font-medium text-foreground">
              Обрано: {selectedIds.length}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkBusy}
              onClick={() => runBulk(async () => `Додано в новинки: ${await adminBulkNewArrivals(selectedIds, true)}.`)}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              У новинки
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkBusy}
              onClick={() => runBulk(async () => `Прибрано з новинок: ${await adminBulkNewArrivals(selectedIds, false)}.`)}
            >
              Прибрати з новинок
            </Button>
            {categories.length > 0 ? (
              <div className="flex items-center gap-2">
                <Select value={bulkMoveTarget} onValueChange={setBulkMoveTarget}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Перенести в категорію…" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.slug}>
                        {c.titleUa}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  disabled={bulkBusy || !bulkMoveTarget}
                  onClick={() =>
                    runBulk(async () => {
                      const moved = await adminBulkMoveSelected(selectedIds, bulkMoveTarget)
                      setBulkMoveTarget("")
                      return `Перенесено: ${moved}.`
                    })
                  }
                >
                  Перенести
                </Button>
              </div>
            ) : null}
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Зняти виділення
            </Button>
            {bulkResult ? <span className="text-sm text-muted-foreground">{bulkResult}</span> : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {filtered.length === products.length
              ? `Усі товари ${products.length > 0 ? `(${products.length})` : ""}`
              : `Знайдено: ${filtered.length} з ${products.length}`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : products.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Товарів у базі даних ще немає. Натисніть &quot;Додати товар&quot; або запустіть seed.
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              За вибраними фільтрами товарів не знайдено.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allVisibleSelected ? true : someVisibleSelected ? "indeterminate" : false}
                        onCheckedChange={toggleSelectAll}
                        aria-label="Вибрати всі"
                      />
                    </TableHead>
                    <TableHead className="w-16">Фото</TableHead>
                    <TableHead>Назва</TableHead>
                    <TableHead>Слаг</TableHead>
                    <TableHead>Категорія</TableHead>
                    <TableHead>Ціна</TableHead>
                    <TableHead className="text-center">Порядок</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((product) => (
                    <TableRow key={product.id} data-state={selected.has(product.id) ? "selected" : undefined}>
                      <TableCell>
                        <Checkbox
                          checked={selected.has(product.id)}
                          onCheckedChange={() => toggleSelect(product.id)}
                          aria-label={`Вибрати ${product.titleUa}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="relative h-12 w-12 overflow-hidden rounded-md border border-border bg-muted">
                          {product.mainImage ? (
                            <Image
                              src={product.mainImage || "/placeholder.svg"}
                              alt={product.titleUa}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageOff className="h-4 w-4" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          {product.titleUa}
                          {product.isNew ? (
                            <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                              <Sparkles className="h-3 w-3" aria-hidden="true" />
                              Новинка
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{product.slug}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {categoryLabel(categories, product.category)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatPriceCell(product)}</TableCell>
                      <TableCell className="text-center text-muted-foreground">{product.sortOrder}</TableCell>
                      <TableCell>
                        <Badge variant={product.isActive ? "default" : "secondary"}>
                          {product.isActive ? "Активний" : "Прихований"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="bg-transparent">
                            <Link href={`/admin/products/${product.id}`} aria-label={`Редагувати ${product.titleUa}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === product.id}
                            onClick={() => toggleNew(product)}
                            className="bg-transparent"
                          >
                            {product.isNew ? "Не новинка" : "Новинка"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === product.id}
                            onClick={() => toggleActive(product)}
                            className="bg-transparent"
                          >
                            {product.isActive ? "Сховати" : "Показати"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busyId === product.id}
                            onClick={() => remove(product)}
                            aria-label={`Видалити ${product.titleUa}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
