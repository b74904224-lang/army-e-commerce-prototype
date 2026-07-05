"use client"

import useSWR from "swr"
import Link from "next/link"
import { adminFetcher, type AdminStatus } from "@/lib/admin-api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Package, ShoppingCart, Users, Database, FileText, ImageIcon, Clock } from "lucide-react"

// Friendly labels for the recent-activity feed (mirrors the audit log).
const ACTION_LABELS: Record<string, string> = {
  create: "Створено",
  update: "Оновлено",
  delete: "Видалено",
  hardDelete: "Видалено назавжди",
  softDelete: "Приховано",
  restore: "Відновлено",
  publish: "Опубліковано",
  unpublish: "Знято з публікації",
  archive: "Архівовано",
  export: "Експортовано",
  login: "Вхід",
}
const ENTITY_LABELS: Record<string, string> = {
  product: "товар",
  category: "категорія",
  page: "сторінка",
  homepage: "головна",
  media: "медіа",
  navigation: "меню",
  settings: "налаштування",
  order: "замовлення",
  user: "користувач",
  backup: "резервна копія",
}

export default function AdminOverviewPage() {
  const { data, error, isLoading } = useSWR<AdminStatus>("/api/admin/status", adminFetcher, {
    revalidateOnFocus: false,
  })

  const cards = [
    {
      label: "Товари",
      value: data?.counts.products,
      sub: data ? `${data.counts.activeProducts} активних` : undefined,
      href: "/admin/products",
      icon: Package,
    },
    {
      label: "Замовлення",
      value: data?.counts.orders,
      sub: data ? `${data.counts.newOrders} нових` : undefined,
      href: "/admin/orders",
      icon: ShoppingCart,
    },
    {
      label: "Сторінки",
      value: data?.counts.pages,
      sub: data ? `${data.counts.draftPages} чернеток` : undefined,
      href: "/admin/pages",
      icon: FileText,
    },
    {
      label: "Медіа",
      value: data?.counts.media,
      sub: undefined,
      href: "/admin/media",
      icon: ImageIcon,
    },
    {
      label: "Користувачі",
      value: data?.counts.users,
      sub: undefined,
      href: "/admin/users",
      icon: Users,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Огляд</h1>
        <p className="mt-1 text-sm text-muted-foreground">Панель керування магазином ARMYTAK</p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити дані панелі.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.label} href={card.href}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.label}</CardTitle>
                  <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold text-foreground">
                    {isLoading ? "…" : (card.value ?? 0)}
                  </p>
                  {card.sub ? <p className="mt-1 text-xs text-muted-foreground">{card.sub}</p> : null}
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0">
            <Clock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <CardTitle className="text-base">Остання активність</CardTitle>
              <CardDescription>Нещодавні дії в адмін-панелі</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Завантаження…</p>
            ) : !data || data.recent.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">Ще немає записів.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {data.recent.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <Badge variant="secondary">{ACTION_LABELS[r.action] ?? r.action}</Badge>
                      <span className="text-muted-foreground">{ENTITY_LABELS[r.entityType] ?? r.entityType}</span>
                    </span>
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString("uk-UA")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {data && data.recent.length > 0 ? (
              <Link
                href="/admin/audit-log"
                className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
              >
                Переглянути весь журнал →
              </Link>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0">
            <Database className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <div>
              <CardTitle className="text-base">Джерело даних</CardTitle>
              <CardDescription>Режим роботи сховища в реальному часі</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Активне джерело</span>
              <span className="font-medium text-foreground">
                {data?.source === "database" ? "PostgreSQL" : "Файли (резервний режим)"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">DATABASE_URL налаштовано</span>
              <span className="font-medium text-foreground">{data?.dbConfigured ? "Так" : "Ні"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">База даних доступна</span>
              <span className="font-medium text-foreground">{data?.dbReachable ? "Так" : "Ні"}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
