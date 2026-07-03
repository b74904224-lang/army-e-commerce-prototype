"use client"

import useSWR from "swr"
import { useState } from "react"
import { adminFetcher, adminUpdateOrderStatus, type AdminOrder } from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const STATUS_LABELS: Record<AdminOrder["status"], string> = {
  NEW: "Новий",
  PROCESSING: "В обробці",
  COMPLETED: "Виконаний",
  CANCELLED: "Скасований",
}

const STATUS_VARIANTS: Record<AdminOrder["status"], "default" | "secondary" | "outline" | "destructive"> = {
  NEW: "default",
  PROCESSING: "secondary",
  COMPLETED: "outline",
  CANCELLED: "destructive",
}

function formatTotal(order: AdminOrder): string {
  if (order.totalMode === "FIXED" && order.totalAmount && order.totalAmount > 0) {
    return `${order.totalAmount.toLocaleString("uk-UA")} грн`
  }
  return "Ціна за запитом"
}

export default function AdminOrdersPage() {
  const { data, error, isLoading, mutate } = useSWR<{ orders: AdminOrder[] }>(
    "/api/admin/orders",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  const [busyId, setBusyId] = useState<string | null>(null)

  async function changeStatus(order: AdminOrder, status: AdminOrder["status"]) {
    setBusyId(order.id)
    try {
      await adminUpdateOrderStatus(order.id, status)
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  const orders = data?.orders ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Замовлення</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Замовлення, збережені в базі даних. Файловий бекап (orders.jsonl) залишається джерелом істини.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити замовлення. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Замовлень у базі даних ще немає.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Замовлення {order.orderNumber}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {new Date(order.createdAt).toLocaleString("uk-UA")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={STATUS_VARIANTS[order.status]}>{STATUS_LABELS[order.status]}</Badge>
                  <Select
                    value={order.status}
                    onValueChange={(value) => changeStatus(order, value as AdminOrder["status"])}
                    disabled={busyId === order.id}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(STATUS_LABELS) as AdminOrder["status"][]).map((status) => (
                        <SelectItem key={status} value={status}>
                          {STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Клієнт: </span>
                    <span className="text-foreground">{order.customerName}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Телефон: </span>
                    <span className="text-foreground">{order.customerPhone}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Сума: </span>
                    <span className="font-medium text-foreground">{formatTotal(order)}</span>
                  </div>
                </div>
                <div className="rounded-md border border-border">
                  <ul className="divide-y divide-border">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between px-3 py-2 text-sm">
                        <span className="text-foreground">
                          {item.productTitle} <span className="text-muted-foreground">×{item.quantity}</span>
                        </span>
                        <span className="text-muted-foreground">
                          {item.priceMode === "FIXED" && item.price && item.price > 0
                            ? `${item.price.toLocaleString("uk-UA")} грн`
                            : "Ціна за запитом"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
