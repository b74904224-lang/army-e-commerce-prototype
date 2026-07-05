"use client"

import useSWR from "swr"
import { useMemo, useState } from "react"
import {
  adminFetcher,
  adminUpdateUserRole,
  type AdminUser,
  type AdminProfile,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ROLE_LABELS } from "@/lib/admin-permissions"
import { Loader2, Search } from "lucide-react"

const ASSIGNABLE_ROLES: AdminUser["role"][] = ["USER", "ADMIN", "MANAGER", "CONTENT_EDITOR", "ORDERS_MANAGER"]

export default function AdminUsersPage() {
  const { data, error, isLoading, mutate } = useSWR<{ users: AdminUser[] }>(
    "/api/admin/users",
    adminFetcher,
    { revalidateOnFocus: false },
  )
  // Current admin, so we can prevent self-demotion.
  const { data: meData } = useSWR<{ admin: AdminProfile }>("/api/admin/me", adminFetcher, {
    revalidateOnFocus: false,
  })
  const myEmail = meData?.admin.email ?? null

  const [query, setQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<"ALL" | AdminUser["role"]>("ALL")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const users = data?.users ?? []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false
      if (!q) return true
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q)
      )
    })
  }, [users, query, roleFilter])

  async function changeRole(user: AdminUser, nextRole: AdminUser["role"]) {
    if (nextRole === user.role) return
    setActionError(null)
    setBusyId(user.id)
    try {
      await adminUpdateUserRole(user.id, nextRole)
      await mutate()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Не вдалося змінити роль.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Користувачі</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Зареєстровані користувачі з бази даних. Паролі ніколи не відображаються.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити користувачів. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}
      {actionError ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за поштою, ім'ям або телефоном"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["ALL", ...ASSIGNABLE_ROLES] as const).map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={roleFilter === r ? "default" : "outline"}
              onClick={() => setRoleFilter(r)}
            >
              {r === "ALL" ? "Усі" : (ROLE_LABELS[r] ?? r)}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Усі користувачі {filtered.length > 0 ? `(${filtered.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {users.length === 0 ? "Користувачів у базі даних ще немає." : "Немає користувачів за цим фільтром."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Пошта</TableHead>
                    <TableHead>Ім&apos;я</TableHead>
                    <TableHead>Телефон</TableHead>
                    <TableHead>Замовлень</TableHead>
                    <TableHead>Роль</TableHead>
                    <TableHead>Реєстрація</TableHead>
                    <TableHead className="text-right">Дія</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((user) => {
                    const isSelf = myEmail !== null && user.email === myEmail
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium text-foreground">
                          {user.email}
                          {isSelf ? <span className="ml-2 text-xs text-muted-foreground">(ви)</span> : null}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.name ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{user.phone ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{user.orderCount ?? 0}</TableCell>
                        <TableCell>
                          <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
                            {ROLE_LABELS[user.role] ?? user.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(user.createdAt).toLocaleDateString("uk-UA")}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {busyId === user.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            ) : null}
                            <Select
                              value={user.role}
                              disabled={isSelf || busyId === user.id}
                              onValueChange={(v) => changeRole(user, v as AdminUser["role"])}
                            >
                              <SelectTrigger
                                className="w-[190px]"
                                title={isSelf ? "Не можна змінити власну роль" : undefined}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ASSIGNABLE_ROLES.map((r) => (
                                  <SelectItem key={r} value={r}>
                                    {ROLE_LABELS[r] ?? r}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
