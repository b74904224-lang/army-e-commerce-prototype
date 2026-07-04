"use client"

import useSWR from "swr"
import Link from "next/link"
import { adminFetcher, type AdminSitePage } from "@/lib/admin-api"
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
import { Pencil, FileText } from "lucide-react"

function hasContent(p: AdminSitePage): boolean {
  return Boolean((p.contentUa + p.contentRu + p.contentEn).trim())
}

export default function AdminPagesPage() {
  const { data, error, isLoading } = useSWR<{ pages: AdminSitePage[] }>(
    "/api/admin/pages",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const pages = data?.pages ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
          <FileText className="h-6 w-6 text-primary" aria-hidden="true" />
          Сторінки
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Редагування текстових сторінок сайту (Про бренд, Доставка, Повернення тощо). Якщо сторінка
          порожня, на сайті показується вбудований текст за замовчуванням.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити сторінки. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Усі сторінки</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Назва</TableHead>
                    <TableHead>Слаг</TableHead>
                    <TableHead>Контент</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pages.map((page) => (
                    <TableRow key={page.slug}>
                      <TableCell className="font-medium text-foreground">{page.titleUa}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">/{page.slug}</TableCell>
                      <TableCell>
                        {hasContent(page) ? (
                          <Badge variant="default">Свій текст</Badge>
                        ) : (
                          <Badge variant="secondary">За замовчуванням</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={page.isActive ? "default" : "secondary"}>
                          {page.isActive ? "Активна" : "Прихована"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-2">
                          <Button asChild variant="outline" size="sm" className="bg-transparent">
                            <Link href={`/admin/pages/${page.slug}`} aria-label={`Редагувати ${page.titleUa}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Edit
                            </Link>
                          </Button>
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/${page.slug}`} target="_blank" rel="noopener noreferrer">
                              Переглянути
                            </Link>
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
