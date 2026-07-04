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
import { Loader2, Search, Shield, ShieldOff } from "lucide-react"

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

  async function toggleRole(user: AdminUser) {
    setActionError(null)
    const nextRole: AdminUser["role"] = user.role === "ADMIN" ? "USER" : "ADMIN"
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
        <div className="flex gap-2">
          {(["ALL", "ADMIN", "USER"] as const).map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={roleFilter === r ? "default" : "outline"}
              onClick={() => setRoleFilter(r)}
            >
              {r === "ALL" ? "Усі" : r}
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
                          <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>{user.role}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(user.createdAt).toLocaleDateString("uk-UA")}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isSelf || busyId === user.id}
                            title={isSelf ? "Не можна змінити власну роль" : undefined}
                            onClick={() => toggleRole(user)}
                          >
                            {busyId === user.id ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : user.role === "ADMIN" ? (
                              <ShieldOff className="mr-2 h-4 w-4" />
                            ) : (
                              <Shield className="mr-2 h-4 w-4" />
                            )}
                            {user.role === "ADMIN" ? "Зняти адміна" : "Зробити адміном"}
                          </Button>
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
