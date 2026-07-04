"use client"

import useSWR from "swr"
import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  adminFetcher,
  adminGetNewArrivals,
  adminAddNewArrival,
  adminRemoveNewArrival,
  adminReorderNewArrivals,
  type AdminProduct,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ArrowUp, ArrowDown, X, Plus, ImageOff, Search, Save, Sparkles } from "lucide-react"

export default function AdminNewArrivalsPage() {
  const {
    data: allData,
    error,
    isLoading,
    mutate: mutateAll,
  } = useSWR<{ products: AdminProduct[] }>("/api/admin/products", adminFetcher, {
    revalidateOnFocus: false,
  })

  // Ordered list of new arrivals (local, editable). Loaded from the dedicated
  // endpoint so it comes back already sorted by newSortOrder.
  const [order, setOrder] = useState<AdminProduct[]>([])
  const [loadingOrder, setLoadingOrder] = useState(true)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  async function reload() {
    setLoadingOrder(true)
    try {
      const products = await adminGetNewArrivals()
      setOrder(products)
      setDirty(false)
    } catch {
      setOrder([])
    } finally {
      setLoadingOrder(false)
    }
  }

  useEffect(() => {
    reload()
  }, [])

  const currentIds = useMemo(() => new Set(order.map((p) => p.id)), [order])

  // Candidate products to add: everything not already in new arrivals, filtered
  // by the search query.
  const candidates = useMemo(() => {
    const all = allData?.products ?? []
    const q = query.trim().toLowerCase()
    return all
      .filter((p) => !currentIds.has(p.id))
      .filter((p) => {
        if (!q) return true
        return `${p.titleUa} ${p.slug}`.toLowerCase().includes(q)
      })
      .slice(0, 30)
  }, [allData, currentIds, query])

  function move(index: number, delta: number) {
    setOrder((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setDirty(true)
  }

  async function addProduct(product: AdminProduct) {
    setBusyId(product.id)
    setMessage(null)
    try {
      await adminAddNewArrival(product.id)
      setOrder((prev) => [...prev, product])
      await mutateAll()
    } catch {
      setMessage("Не вдалося додати товар.")
    } finally {
      setBusyId(null)
    }
  }

  async function removeProduct(product: AdminProduct) {
    setBusyId(product.id)
    setMessage(null)
    try {
      await adminRemoveNewArrival(product.id)
      setOrder((prev) => prev.filter((p) => p.id !== product.id))
      await mutateAll()
    } catch {
      setMessage("Не вдалося прибрати товар.")
    } finally {
      setBusyId(null)
    }
  }

  async function saveOrder() {
    setSaving(true)
    setMessage(null)
    try {
      await adminReorderNewArrivals(order.map((p) => p.id))
      setDirty(false)
      setMessage("Порядок збережено.")
    } catch {
      setMessage("Не вдалося зберегти порядок.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
            <Sparkles className="h-6 w-6 text-primary" aria-hidden="true" />
            Новинки
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Товари з цього списку показуються в блоці «Новинки» на головній сторінці у вказаному порядку.
          </p>
        </div>
        <Button type="button" onClick={saveOrder} disabled={!dirty || saving}>
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? "Збереження…" : "Зберегти порядок"}
        </Button>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити дані. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}
      {message ? (
        <p className="rounded-md bg-primary/10 px-4 py-3 text-sm text-primary" role="status">
          {message}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Current new arrivals, ordered */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              У блоці «Новинки» {order.length > 0 ? `(${order.length})` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingOrder ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
            ) : order.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Список порожній. Додайте товари з правої колонки.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {order.map((product, index) => (
                  <li
                    key={product.id}
                    className="flex items-center gap-3 rounded-md border border-border bg-card p-2"
                  >
                    <span className="w-6 text-center text-sm font-medium text-muted-foreground">{index + 1}</span>
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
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
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{product.titleUa}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{product.slug}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                        aria-label="Вгору"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={index === order.length - 1}
                        onClick={() => move(index, 1)}
                        aria-label="Вниз"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={busyId === product.id}
                        onClick={() => removeProduct(product)}
                        aria-label={`Прибрати ${product.titleUa}`}
                      >
                        <X className="h-4 w-4 text-destructive" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {dirty ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Порядок змінено. Не забудьте натиснути «Зберегти порядок».
              </p>
            ) : null}
          </CardContent>
        </Card>

        {/* Add products */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Додати товар</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук товару за назвою або слагом…"
                className="pl-8"
              />
            </div>
            {isLoading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
            ) : candidates.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {query ? "Нічого не знайдено." : "Усі товари вже в новинках."}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {candidates.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center gap-3 rounded-md border border-border bg-card p-2"
                  >
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                      {product.mainImage ? (
                        <Image
                          src={product.mainImage || "/placeholder.svg"}
                          alt={product.titleUa}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <ImageOff className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{product.titleUa}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{product.slug}</p>
                    </div>
                    {!product.isActive ? (
                      <Badge variant="secondary" className="shrink-0">
                        Прихований
                      </Badge>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0 bg-transparent"
                      disabled={busyId === product.id}
                      onClick={() => addProduct(product)}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Додати
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Керувати товарами повністю можна у розділі{" "}
              <Link href="/admin/products" className="underline hover:text-foreground">
                Товари
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
