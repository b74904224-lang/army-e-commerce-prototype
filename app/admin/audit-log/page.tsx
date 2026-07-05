"use client"

import useSWR from "swr"
import { useMemo, useState } from "react"
import { adminGetAuditLog, type AdminAuditLogEntry } from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Search } from "lucide-react"

// Friendly labels for the machine action/entity codes recorded on the backend.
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
  login: "Вхід",
  addNewArrival: "Додано в новинки",
  removeNewArrival: "Прибрано з новинок",
  reorderNewArrivals: "Змінено порядок новинок",
  bulkNewArrivals: "Масова зміна новинок",
  reorder: "Змінено порядок",
}

const ENTITY_LABELS: Record<string, string> = {
  product: "Товар",
  category: "Категорія",
  page: "Сторінка",
  homepage: "Головна",
  media: "Медіа",
  navigation: "Меню",
  settings: "Налаштування",
  order: "Замовлення",
  user: "Користувач",
}

function actionVariant(action: string): "default" | "secondary" | "destructive" {
  if (action.toLowerCase().includes("delete")) return "destructive"
  if (action === "create" || action === "publish" || action === "restore") return "default"
  return "secondary"
}

export default function AdminAuditLogPage() {
  const { data, error, isLoading } = useSWR("admin-audit-log", () => adminGetAuditLog({ limit: 300 }), {
    revalidateOnFocus: false,
  })
  const [query, setQuery] = useState("")
  const [entityFilter, setEntityFilter] = useState<string>("ALL")

  const logs = data ?? []
  const entityTypes = useMemo(() => {
    const set = new Set<string>()
    for (const l of logs) set.add(l.entityType)
    return Array.from(set).sort()
  }, [logs])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return logs.filter((l) => {
      if (entityFilter !== "ALL" && l.entityType !== entityFilter) return false
      if (!q) return true
      return (
        l.action.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q) ||
        (l.entityId ?? "").toLowerCase().includes(q) ||
        (l.admin?.email ?? "").toLowerCase().includes(q)
      )
    })
  }, [logs, query, entityFilter])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Журнал дій</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Хронологія змін, зроблених в адмін-панелі. Записується автоматично для кожної дії.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити журнал. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за дією, об'єктом або автором"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={entityFilter === "ALL" ? "default" : "outline"}
            onClick={() => setEntityFilter("ALL")}
          >
            Усі
          </Button>
          {entityTypes.map((t) => (
            <Button
              key={t}
              type="button"
              size="sm"
              variant={entityFilter === t ? "default" : "outline"}
              onClick={() => setEntityFilter(t)}
            >
              {ENTITY_LABELS[t] ?? t}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Записи {filtered.length > 0 ? `(${filtered.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {logs.length === 0 ? "Журнал порожній." : "Немає записів за цим фільтром."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Дата</TableHead>
                    <TableHead>Автор</TableHead>
                    <TableHead>Дія</TableHead>
                    <TableHead>Об&apos;єкт</TableHead>
                    <TableHead>ID об&apos;єкта</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((entry: AdminAuditLogEntry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {new Date(entry.createdAt).toLocaleString("uk-UA")}
                      </TableCell>
                      <TableCell className="text-foreground">
                        {entry.admin?.email ?? <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant={actionVariant(entry.action)}>
                          {ACTION_LABELS[entry.action] ?? entry.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {ENTITY_LABELS[entry.entityType] ?? entry.entityType}
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate font-mono text-xs text-muted-foreground">
                        {entry.entityId ?? "—"}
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
