"use client"

import useSWR from "swr"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  adminFetcher,
  adminUpdateCategory,
  adminDeleteCategory,
  type AdminCategory,
} from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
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
import { Trash2, Pencil, Plus, ImageOff, ArrowUp, ArrowDown } from "lucide-react"

export default function AdminCategoriesPage() {
  const { data, error, isLoading, mutate } = useSWR<{ categories: AdminCategory[] }>(
    "/api/admin/categories",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const categories = data?.categories ?? []

  async function toggleActive(category: AdminCategory) {
    setBusyId(category.id)
    try {
      await adminUpdateCategory(category.id, { isActive: !category.isActive })
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  // Swaps sortOrder with the adjacent category so managers can reorder in place.
  async function move(index: number, direction: -1 | 1) {
    const target = categories[index + direction]
    const current = categories[index]
    if (!target || !current) return
    setBusyId(current.id)
    try {
      await Promise.all([
        adminUpdateCategory(current.id, { sortOrder: target.sortOrder }),
        adminUpdateCategory(target.id, { sortOrder: current.sortOrder }),
      ])
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  async function remove(category: AdminCategory) {
    if (category.productCount > 0) {
      const others = categories.filter((c) => c.id !== category.id)
      const target = window.prompt(
        `У категорії "${category.titleUa}" ще ${category.productCount} товар(ів).\n\n` +
          `Щоб видалити її, впишіть слаг категорії, у яку перенести ці товари:\n` +
          others.map((c) => `• ${c.slug}`).join("\n"),
        others[0]?.slug ?? "",
      )
      if (!target) return
      setBusyId(category.id)
      try {
        await adminDeleteCategory(category.id, { reassignTo: target.trim() })
        await mutate()
      } catch (err) {
        window.alert(err instanceof ApiError ? err.message : "Не вдалося видалити категорію.")
      } finally {
        setBusyId(null)
      }
      return
    }

    if (!window.confirm(`Видалити категорію "${category.titleUa}"? Цю дію не можна скасувати.`)) return
    setBusyId(category.id)
    try {
      await adminDeleteCategory(category.id)
      await mutate()
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : "Не вдалося видалити категорію.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Категорії</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Керування розділами каталогу. Назви, опис та фото зберігаються у базі даних.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/categories/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Додати категорію
          </Link>
        </Button>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити категорії. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Усі категорії {categories.length > 0 ? `(${categories.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : categories.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Категорій у базі даних ще немає. Натисніть &quot;Додати категорію&quot; або запустіть seed.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Фото</TableHead>
                    <TableHead>Назва</TableHead>
                    <TableHead>Слаг</TableHead>
                    <TableHead className="text-center">Товарів</TableHead>
                    <TableHead className="text-center">Порядок</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((category, index) => (
                    <TableRow key={category.id}>
                      <TableCell>
                        <div className="relative h-12 w-12 overflow-hidden rounded-md border border-border bg-muted">
                          {category.image ? (
                            <Image
                              src={category.image || "/placeholder.svg"}
                              alt={category.titleUa}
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
                      <TableCell className="font-medium text-foreground">{category.titleUa}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{category.slug}</TableCell>
                      <TableCell className="text-center text-muted-foreground">{category.productCount}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={busyId === category.id || index === 0}
                            onClick={() => move(index, -1)}
                            aria-label="Пересунути вище"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <span className="w-6 text-center text-xs text-muted-foreground">{category.sortOrder}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={busyId === category.id || index === categories.length - 1}
                            onClick={() => move(index, 1)}
                            aria-label="Пересунути нижче"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={category.isActive ? "default" : "secondary"}>
                          {category.isActive ? "Активна" : "Прихована"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="bg-transparent">
                            <Link href={`/admin/categories/${category.id}`} aria-label={`Редагувати ${category.titleUa}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === category.id}
                            onClick={() => toggleActive(category)}
                            className="bg-transparent"
                          >
                            {category.isActive ? "Сховати" : "Показати"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busyId === category.id}
                            onClick={() => remove(category)}
                            aria-label={`Видалити ${category.titleUa}`}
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
