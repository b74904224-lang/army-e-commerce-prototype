"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { adminLogout } from "@/lib/admin-api"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingCart,
  Users,
  LogOut,
  Sparkles,
  FileText,
  Home,
  Settings,
} from "lucide-react"

const LINKS = [
  { href: "/admin", label: "Огляд", icon: LayoutDashboard },
  { href: "/admin/products", label: "Товари", icon: Package },
  { href: "/admin/new-arrivals", label: "Новинки", icon: Sparkles },
  { href: "/admin/categories", label: "Категорії", icon: FolderTree },
  { href: "/admin/orders", label: "Замовлення", icon: ShoppingCart },
  { href: "/admin/homepage", label: "Головна", icon: Home },
  { href: "/admin/pages", label: "Сторінки", icon: FileText },
  { href: "/admin/users", label: "Користувачі", icon: Users },
  { href: "/admin/settings", label: "Налаштування", icon: Settings },
]

export function AdminNav({ email }: { email: string | null }) {
  const pathname = usePathname()
  const router = useRouter()

  function handleLogout() {
    adminLogout()
    router.replace("/admin/login")
  }

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-6">
          <Link href="/admin" className="text-base font-semibold text-card-foreground">
            ARMYTAK <span className="text-muted-foreground">Admin</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {LINKS.map((link) => {
              const active = link.href === "/admin" ? pathname === link.href : pathname.startsWith(link.href)
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {email ? <span className="hidden text-sm text-muted-foreground sm:inline">{email}</span> : null}
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2 bg-transparent">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Вийти
          </Button>
        </div>
      </div>
    </header>
  )
}
