"use client"

import useSWR from "swr"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  adminFetcher,
  adminRequest,
  adminDeleteProduct,
  type AdminProduct,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Trash2, Pencil, Plus, ImageOff } from "lucide-react"

function formatPriceCell(product: AdminProduct): string {
  if (product.priceMode === "FIXED" && product.price && product.price > 0) {
    return `${product.price.toLocaleString("uk-UA")} ${product.currency}`
  }
  return "Ціна за запитом"
}

export default function AdminProductsPage() {
  const { data, error, isLoading, mutate } = useSWR<{ products: AdminProduct[] }>(
    "/api/admin/products",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const [busyId, setBusyId] = useState<string | null>(null)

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

  async function remove(product: AdminProduct) {
    // Soft delete by default: the product is hidden, not physically removed.
    if (!window.confirm(`Видалити товар "${product.titleUa}"?\n\nВін стане прихованим і зникне з каталогу. Це можна скасувати кнопкою "Показати".`)) {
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

  const products = data?.products ?? []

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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Усі товари {products.length > 0 ? `(${products.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : products.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Товарів у базі даних ще немає. Натисніть &quot;Додати товар&quot; або запустіть seed.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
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
                  {products.map((product) => (
                    <TableRow key={product.id}>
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
                      <TableCell className="font-medium text-foreground">{product.titleUa}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{product.slug}</TableCell>
                      <TableCell className="text-muted-foreground">{product.category}</TableCell>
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
