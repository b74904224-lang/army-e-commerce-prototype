"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { adminLogout, type AdminProfile, type AdminPermission } from "@/lib/admin-api"
import { resolvePermissions, ROLE_LABELS } from "@/lib/admin-permissions"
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
  ImageIcon,
  Menu as MenuIcon,
  ScrollText,
  DatabaseBackup,
} from "lucide-react"

// Each link declares the permission required to see it. `null` = always visible
// (the dashboard). Gating here only tidies the UI; the backend enforces access.
const LINKS: { href: string; label: string; icon: typeof LayoutDashboard; permission: AdminPermission | null }[] = [
  { href: "/admin", label: "Огляд", icon: LayoutDashboard, permission: null },
  { href: "/admin/products", label: "Товари", icon: Package, permission: "products" },
  { href: "/admin/new-arrivals", label: "Новинки", icon: Sparkles, permission: "products" },
  { href: "/admin/categories", label: "Категорії", icon: FolderTree, permission: "categories" },
  { href: "/admin/orders", label: "Замовлення", icon: ShoppingCart, permission: "orders" },
  { href: "/admin/homepage", label: "Головна", icon: Home, permission: "homepage" },
  { href: "/admin/pages", label: "Сторінки", icon: FileText, permission: "pages" },
  { href: "/admin/media", label: "Медіа", icon: ImageIcon, permission: "media" },
  { href: "/admin/navigation", label: "Меню", icon: MenuIcon, permission: "navigation" },
  { href: "/admin/users", label: "Користувачі", icon: Users, permission: "users" },
  { href: "/admin/settings", label: "Налаштування", icon: Settings, permission: "settings" },
  { href: "/admin/audit-log", label: "Журнал", icon: ScrollText, permission: "audit" },
  { href: "/admin/backups", label: "Резервні копії", icon: DatabaseBackup, permission: "backups" },
]

export function AdminNav({ profile }: { profile: AdminProfile | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const permissions = resolvePermissions(profile)

  function handleLogout() {
    adminLogout()
    router.replace("/admin/login")
  }

  const visibleLinks = LINKS.filter((l) => l.permission === null || permissions.includes(l.permission))
  const roleLabel = profile ? (ROLE_LABELS[profile.role] ?? profile.role) : null

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-6">
          <Link href="/admin" className="text-base font-semibold text-card-foreground">
            ARMYTAK <span className="text-muted-foreground">Admin</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {visibleLinks.map((link) => {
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
          {profile ? (
            <span className="hidden text-sm text-muted-foreground sm:flex sm:flex-col sm:items-end sm:leading-tight">
              <span>{profile.email}</span>
              {roleLabel ? <span className="text-xs text-muted-foreground/70">{roleLabel}</span> : null}
            </span>
          ) : null}
          <Button variant="outline" size="sm" onClick={handleLogout} className="gap-2 bg-transparent">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Вийти
          </Button>
        </div>
      </div>
    </header>
  )
}
