"use client"

import useSWR from "swr"
import { useState } from "react"
import {
  adminFetcher,
  adminRequest,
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
import { Trash2 } from "lucide-react"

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
    if (!window.confirm(`Видалити товар "${product.titleUa}"?`)) return
    setBusyId(product.id)
    try {
      await adminRequest(`/api/admin/products/${product.id}`, { method: "DELETE" })
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  const products = data?.products ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Товари</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Керування каталогом. Дані зберігаються у базі даних.
        </p>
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
              Товарів у базі даних ще немає. Запустіть seed або створіть товар через API.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Назва</TableHead>
                    <TableHead>Категорія</TableHead>
                    <TableHead>Ціна</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium text-foreground">{product.titleUa}</TableCell>
                      <TableCell className="text-muted-foreground">{product.category}</TableCell>
                      <TableCell className="text-muted-foreground">{formatPriceCell(product)}</TableCell>
                      <TableCell>
                        <Badge variant={product.isActive ? "default" : "secondary"}>
                          {product.isActive ? "Активний" : "Прихований"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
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
