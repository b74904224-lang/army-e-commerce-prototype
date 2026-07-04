"use client"

import useSWR from "swr"
import { useMemo, useState } from "react"
import { adminFetcher, adminUpdateOrderStatus, type AdminOrder } from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2, Search, Save, StickyNote } from "lucide-react"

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
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"ALL" | AdminOrder["status"]>("ALL")

  // Local buffer for admin comments (only saved on button click).
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({})
  const [savingNote, setSavingNote] = useState<string | null>(null)

  const orders = data?.orders ?? []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false
      if (!q) return true
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.customerEmail ?? "").toLowerCase().includes(q)
      )
    })
  }, [orders, query, statusFilter])

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: orders.length, NEW: 0, PROCESSING: 0, COMPLETED: 0, CANCELLED: 0 }
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1
    return c
  }, [orders])

  async function changeStatus(order: AdminOrder, status: AdminOrder["status"]) {
    setBusyId(order.id)
    try {
      await adminUpdateOrderStatus(order.id, { status })
      await mutate()
    } finally {
      setBusyId(null)
    }
  }

  async function saveNote(order: AdminOrder) {
    setSavingNote(order.id)
    try {
      await adminUpdateOrderStatus(order.id, { adminComment: noteDraft[order.id] ?? "" })
      await mutate()
      setNoteDraft((prev) => {
        const next = { ...prev }
        delete next[order.id]
        return next
      })
    } finally {
      setSavingNote(null)
    }
  }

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

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за номером, ім'ям, телефоном або поштою"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["ALL", "NEW", "PROCESSING", "COMPLETED", "CANCELLED"] as const).map((s) => (
            <Button
              key={s}
              type="button"
              size="sm"
              variant={statusFilter === s ? "default" : "outline"}
              onClick={() => setStatusFilter(s)}
            >
              {s === "ALL" ? "Усі" : STATUS_LABELS[s]} ({counts[s] ?? 0})
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {orders.length === 0 ? "Замовлень у базі даних ще немає." : "Немає замовлень за цим фільтром."}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((order) => {
            const hasNoteDraft = noteDraft[order.id] !== undefined
            const noteValue = hasNoteDraft ? noteDraft[order.id] : (order.adminComment ?? "")
            return (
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
                      <a href={`tel:${order.customerPhone.replace(/[^\d+]/g, "")}`} className="text-foreground hover:underline">
                        {order.customerPhone}
                      </a>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Сума: </span>
                      <span className="font-medium text-foreground">{formatTotal(order)}</span>
                    </div>
                    {order.customerEmail ? (
                      <div>
                        <span className="text-muted-foreground">Пошта: </span>
                        <span className="text-foreground">{order.customerEmail}</span>
                      </div>
                    ) : null}
                    {order.deliveryMethod ? (
                      <div>
                        <span className="text-muted-foreground">Доставка: </span>
                        <span className="text-foreground">{order.deliveryMethod}</span>
                      </div>
                    ) : null}
                    {order.deliveryCity || order.deliveryAddress ? (
                      <div>
                        <span className="text-muted-foreground">Адреса: </span>
                        <span className="text-foreground">
                          {[order.deliveryCity, order.deliveryAddress].filter(Boolean).join(", ")}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {order.comment ? (
                    <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">Коментар клієнта: </span>
                      {order.comment}
                    </p>
                  ) : null}

                  <div className="rounded-md border border-border">
                    <ul className="divide-y divide-border">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between px-3 py-2 text-sm">
                          <span className="text-foreground">
                            {item.productTitle} <span className="text-muted-foreground">×{item.quantity}</span>
                            {item.selectedVariants && item.selectedVariants.length > 0 ? (
                              <span className="ml-2 text-xs text-muted-foreground">
                                (
                                {item.selectedVariants
                                  .map((v) => v.optionLabelUa || v.optionLabelRu || v.optionLabelEn || "")
                                  .filter(Boolean)
                                  .join(", ")}
                                )
                              </span>
                            ) : null}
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

                  {/* Manager note */}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={`note-${order.id}`} className="flex items-center gap-2 text-sm">
                      <StickyNote className="h-4 w-4" /> Нотатка менеджера (не видно клієнту)
                    </Label>
                    <Textarea
                      id={`note-${order.id}`}
                      value={noteValue}
                      rows={2}
                      placeholder="Внутрішній коментар до замовлення…"
                      onChange={(e) => setNoteDraft((prev) => ({ ...prev, [order.id]: e.target.value }))}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!hasNoteDraft || savingNote === order.id}
                        onClick={() => saveNote(order)}
                      >
                        {savingNote === order.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="mr-2 h-4 w-4" />
                        )}
                        Зберегти нотатку
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
