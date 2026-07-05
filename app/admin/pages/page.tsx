"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import Link from "next/link"
import {
  adminFetcher,
  adminDeletePage,
  adminUpdatePage,
  adminDuplicatePage,
  type AdminSitePage,
} from "@/lib/admin-api"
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
import { Pencil, FileText, Plus, Copy, CopyPlus, Check, ExternalLink, Eye, EyeOff } from "lucide-react"

function hasContent(p: AdminSitePage): boolean {
  return Boolean((p.contentUa + p.contentRu + p.contentEn).trim())
}

const PUBLISH_STATUS: Record<AdminSitePage["status"], { label: string; variant: "default" | "secondary" | "outline" }> = {
  PUBLISHED: { label: "Опубліковано", variant: "default" },
  DRAFT: { label: "Чернетка", variant: "secondary" },
  ARCHIVED: { label: "В архіві", variant: "outline" },
}

type Filter = "all" | "active" | "hidden" | "header" | "footer" | "mobile" | "quick"

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Усі" },
  { value: "active", label: "Активні" },
  { value: "hidden", label: "Приховані" },
  { value: "header", label: "У шапці" },
  { value: "footer", label: "У футері" },
  { value: "mobile", label: "У мобільному меню" },
  { value: "quick", label: "У швидких посиланнях" },
]

function matchesFilter(p: AdminSitePage, f: Filter): boolean {
  switch (f) {
    case "active":
      return p.isActive
    case "hidden":
      return !p.isActive
    case "header":
      return p.showInHeader
    case "footer":
      return p.showInFooter
    case "mobile":
      return p.showInMobileMenu
    case "quick":
      return p.showInQuickLinks
    default:
      return true
  }
}

/** Small yes/no navigation cell. */
function NavCell({ on }: { on: boolean }) {
  return on ? (
    <Check className="h-4 w-4 text-primary" aria-label="Так" />
  ) : (
    <span className="text-muted-foreground" aria-label="Ні">
      —
    </span>
  )
}

export default function AdminPagesPage() {
  const { data, error, isLoading, mutate } = useSWR<{ pages: AdminSitePage[] }>(
    "/api/admin/pages",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const pages = data?.pages ?? []
  const router = useRouter()

  const [filter, setFilter] = useState<Filter>("all")
  const [copied, setCopied] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [duplicating, setDuplicating] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function duplicatePage(page: AdminSitePage) {
    setActionError(null)
    setDuplicating(page.slug)
    try {
      const copy = await adminDuplicatePage(page.slug)
      await mutate()
      router.push(`/admin/pages/${copy.slug}`)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не вдалося дублювати сторінку.")
      setDuplicating(null)
    }
  }

  const visiblePages = useMemo(() => pages.filter((p) => matchesFilter(p, filter)), [pages, filter])

  async function copyUrl(slug: string) {
    try {
      await navigator.clipboard.writeText(canonical(`/${slug}`))
      setCopied(slug)
      setTimeout(() => setCopied((c) => (c === slug ? null : c)), 1500)
    } catch {
      /* clipboard may be unavailable */
    }
  }

  async function toggleActive(page: AdminSitePage) {
    setActionError(null)
    setBusy(page.slug)
    try {
      if (page.isActive) {
        const label = page.titleUa || page.slug
        if (!window.confirm(`Приховати сторінку «${label}»? Її можна буде знову активувати.`)) {
          setBusy(null)
          return
        }
        await adminDeletePage(page.slug)
      } else {
        await adminUpdatePage(page.slug, { isActive: true })
      }
      await mutate()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не вдалося оновити сторінку.")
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
            Керуйте тим, де кожна сторінка з&apos;являється: у шапці, футері, мобільному меню чи
            швидких посиланнях. Системні сторінки редагуються тут само.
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
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Усі сторінки</CardTitle>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <Button
                key={f.value}
                type="button"
                size="sm"
                variant={filter === f.value ? "default" : "outline"}
                className={filter === f.value ? "" : "bg-transparent"}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : visiblePages.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Немає сторінок для цього фільтра.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Назва</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead className="text-center">Шапка</TableHead>
                    <TableHead className="text-center">Футер</TableHead>
                    <TableHead className="text-center">Моб.</TableHead>
                    <TableHead className="text-center">Швидкі</TableHead>
                    <TableHead className="text-center">Порядок</TableHead>
                    <TableHead className="text-center">Статус</TableHead>
                    <TableHead className="text-right">Дії</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiblePages.map((page) => (
                    <TableRow key={page.slug}>
                      <TableCell className="font-medium text-foreground">
                        <span className="flex items-center gap-2">
                          {page.titleUa || page.slug}
                          {page.isSystem ? (
                            <Badge variant="outline" className="text-xs">
                              Системна
                            </Badge>
                          ) : null}
                          {!hasContent(page) ? (
                            <Badge variant="secondary" className="text-xs">
                              {page.isSystem ? "За замовч." : "Порожня"}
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
                      <TableCell className="text-center">
                        <span className="flex justify-center">
                          <NavCell on={page.showInHeader} />
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="flex justify-center">
                          <NavCell on={page.showInFooter} />
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="flex justify-center">
                          <NavCell on={page.showInMobileMenu} />
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="flex justify-center">
                          <NavCell on={page.showInQuickLinks} />
                        </span>
                      </TableCell>
                      <TableCell className="text-center text-sm text-muted-foreground">
                        {page.sortOrder}
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="flex flex-col items-center gap-1">
                          <Badge variant={PUBLISH_STATUS[page.status].variant}>
                            {PUBLISH_STATUS[page.status].label}
                          </Badge>
                          <Badge variant={page.isActive ? "outline" : "secondary"} className="text-xs">
                            {page.isActive ? "Активна" : "Прихована"}
                          </Badge>
                        </span>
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={duplicating === page.slug}
                            onClick={() => duplicatePage(page)}
                            aria-label={`Дублювати ${page.titleUa || page.slug}`}
                          >
                            <CopyPlus className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy === page.slug}
                            onClick={() => toggleActive(page)}
                            aria-label={
                              page.isActive
                                ? `Приховати ${page.titleUa || page.slug}`
                                : `Показати ${page.titleUa || page.slug}`
                            }
                          >
                            {page.isActive ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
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
