"use client"

import useSWR from "swr"
import Link from "next/link"
import { adminFetcher } from "@/lib/admin-api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Package, ShoppingCart, Users, Database } from "lucide-react"

interface AdminStatus {
  dbConfigured: boolean
  dbReachable: boolean
  source: "database" | "files"
  counts: { products: number; orders: number; users: number }
}

export default function AdminOverviewPage() {
  const { data, error, isLoading } = useSWR<AdminStatus>("/api/admin/status", adminFetcher, {
    revalidateOnFocus: false,
  })

  const cards = [
    { label: "Товари", value: data?.counts.products, href: "/admin/products", icon: Package },
    { label: "Замовлення", value: data?.counts.orders, href: "/admin/orders", icon: ShoppingCart },
    { label: "Користувачі", value: data?.counts.users, href: "/admin/users", icon: Users },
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.label} href={card.href}>
              <Card className="transition-colors hover:border-primary/50">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.label}</CardTitle>
                  <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold text-foreground">
                    {isLoading ? "…" : (card.value ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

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
  )
}
