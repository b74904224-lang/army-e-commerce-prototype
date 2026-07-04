"use client"

import { useState } from "react"
import useSWR from "swr"
import Link from "next/link"
import { adminFetcher, adminDeletePage, type AdminSitePage } from "@/lib/admin-api"
import { canonical } from "@/lib/site-routes"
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
import { Pencil, FileText, Plus, Copy, Check, ExternalLink, EyeOff } from "lucide-react"

function hasContent(p: AdminSitePage): boolean {
  return Boolean((p.contentUa + p.contentRu + p.contentEn).trim())
}

export default function AdminPagesPage() {
  const { data, error, isLoading, mutate } = useSWR<{ pages: AdminSitePage[] }>(
    "/api/admin/pages",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const pages = data?.pages ?? []

  const [copied, setCopied] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function copyUrl(slug: string) {
    try {
      await navigator.clipboard.writeText(canonical(`/${slug}`))
      setCopied(slug)
      setTimeout(() => setCopied((c) => (c === slug ? null : c)), 1500)
    } catch {
      /* clipboard may be unavailable */
    }
  }

  async function archive(page: AdminSitePage) {
    const label = page.titleUa || page.slug
    if (!window.confirm(`Приховати сторінку «${label}»? Її можна буде знову активувати в редакторі.`)) return
    setActionError(null)
    setBusy(page.slug)
    try {
      await adminDeletePage(page.slug)
      await mutate()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не вдалося приховати сторінку.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-foreground">
            <FileText className="h-6 w-6 text-primary" aria-hidden="true" />
            Сторінки
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Створюйте звичайні сторінки сайту (Оптовим покупцям, FAQ тощо) з власним URL, без коду.
            Системні сторінки (Про бренд, Доставка…) редагуються тут само; якщо їх текст порожній,
            на сайті показується вбудований варіант за замовчуванням.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/pages/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Нова сторінка
          </Link>
        </Button>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити сторінки. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}
      {actionError ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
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
                    <TableHead>URL</TableHead>
                    <TableHead>Навігація</TableHead>
                    <TableHead>Контент</TableHead>
                    <TableHead>Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pages.map((page) => (
                    <TableRow key={page.slug}>
                      <TableCell className="font-medium text-foreground">
                        <span className="flex items-center gap-2">
                          {page.titleUa || page.slug}
                          {page.isSystem ? (
                            <Badge variant="outline" className="text-xs">
                              Системна
                            </Badge>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1">
                          <code className="font-mono text-xs text-muted-foreground">/{page.slug}</code>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => copyUrl(page.slug)}
                            aria-label={`Скопіювати публічний URL /${page.slug}`}
                          >
                            {copied === page.slug ? (
                              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </Button>
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {page.showInHeader ? <Badge variant="secondary">Шапка</Badge> : null}
                          {page.showInFooter ? <Badge variant="secondary">Футер</Badge> : null}
                          {!page.showInHeader && !page.showInFooter ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        {hasContent(page) ? (
                          <Badge variant="default">Свій текст</Badge>
                        ) : (
                          <Badge variant="secondary">
                            {page.isSystem ? "За замовчуванням" : "Порожня"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={page.isActive ? "default" : "secondary"}>
                          {page.isActive ? "Активна" : "Прихована"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild variant="outline" size="sm" className="bg-transparent">
                            <Link href={`/admin/pages/${page.slug}`} aria-label={`Редагувати ${page.titleUa}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              Редагувати
                            </Link>
                          </Button>
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              href={`/${page.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Переглянути /${page.slug}`}
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                          {page.isActive ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy === page.slug}
                              onClick={() => archive(page)}
                              aria-label={`Приховати ${page.titleUa || page.slug}`}
                            >
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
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
