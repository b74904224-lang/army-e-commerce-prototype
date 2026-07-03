"use client"

import useSWR from "swr"
import { adminFetcher, type AdminUser } from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function AdminUsersPage() {
  const { data, error, isLoading } = useSWR<{ users: AdminUser[] }>("/api/admin/users", adminFetcher, {
    revalidateOnFocus: false,
  })

  const users = data?.users ?? []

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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Усі користувачі {users.length > 0 ? `(${users.length})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : users.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Користувачів у базі даних ще немає.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Пошта</TableHead>
                    <TableHead>Ім&apos;я</TableHead>
                    <TableHead>Телефон</TableHead>
                    <TableHead>Роль</TableHead>
                    <TableHead>Реєстрація</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium text-foreground">{user.email}</TableCell>
                      <TableCell className="text-muted-foreground">{user.name ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{user.phone ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>{user.role}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {new Date(user.createdAt).toLocaleDateString("uk-UA")}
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
