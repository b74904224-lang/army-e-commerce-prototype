"use client"

// Shared navigation + presentation controls for the CMS page editor (create &
// edit). Purely presentational: it renders inputs and calls back on change.

import Image from "next/image"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { canonical } from "@/lib/site-routes"
import { FOOTER_GROUPS, HEADER_GROUPS } from "@/lib/nav-groups"
import { MediaPicker } from "@/components/admin/media-picker"
import { ExternalLink } from "lucide-react"

export type PageTypeValue = "DEFAULT" | "LANDING" | "INFO"

export interface PageSettingsValues {
  isActive: boolean
  showInHeader: boolean
  showInFooter: boolean
  showInMobileMenu: boolean
  showInQuickLinks: boolean
  headerGroup: string
  footerGroup: string
  navLabelUa: string
  navLabelRu: string
  navLabelEn: string
  sortOrder: number
  pageType: PageTypeValue
  coverImage: string
}

const PAGE_TYPES: { value: PageTypeValue; label: string }[] = [
  { value: "DEFAULT", label: "Звичайна" },
  { value: "INFO", label: "Інформаційна" },
  { value: "LANDING", label: "Лендинг" },
]

export function PageSettingsFields({
  value,
  onChange,
  slug,
}: {
  value: PageSettingsValues
  onChange: (next: PageSettingsValues) => void
  /** Current slug, used to render the final public URL preview. */
  slug?: string
}) {
  const set = (patch: Partial<PageSettingsValues>) => onChange({ ...value, ...patch })
  const publicUrl = slug ? canonical(`/${slug}`) : null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Показ / Навігація</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {/* Public URL preview */}
        <div className="rounded-md border border-border bg-muted/40 px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">Публічна адреса</p>
          {publicUrl ? (
            <a
              href={`/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 font-mono text-sm text-primary hover:underline"
            >
              {publicUrl}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <p className="mt-1 font-mono text-sm text-muted-foreground">
              Адреса з&apos;явиться після вибору слага.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {value.isActive
              ? "Сторінка активна й доступна за цим посиланням."
              : "Сторінка прихована: посилання повертає 404 і не показується в меню."}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Switch id="ps-active" checked={value.isActive} onCheckedChange={(v) => set({ isActive: v })} />
          <Label htmlFor="ps-active">Активна (показувати сторінку на сайті)</Label>
        </div>

        {/* Placement checkboxes */}
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-foreground">Де показувати сторінку</p>
          <p className="text-xs text-muted-foreground">
            Якщо жоден пункт не обрано, сторінка все одно доступна за прямим посиланням, але не
            з&apos;являється в меню.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3">
              <Switch
                id="ps-header"
                checked={value.showInHeader}
                onCheckedChange={(v) => set({ showInHeader: v })}
              />
              <Label htmlFor="ps-header">У шапці (десктоп-меню)</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="ps-mobile"
                checked={value.showInMobileMenu}
                onCheckedChange={(v) => set({ showInMobileMenu: v })}
              />
              <Label htmlFor="ps-mobile">У мобільному меню</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="ps-footer"
                checked={value.showInFooter}
                onCheckedChange={(v) => set({ showInFooter: v })}
              />
              <Label htmlFor="ps-footer">У футері</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id="ps-quick"
                checked={value.showInQuickLinks}
                onCheckedChange={(v) => set({ showInQuickLinks: v })}
              />
              <Label htmlFor="ps-quick">У швидких посиланнях</Label>
            </div>
          </div>
        </div>

        {/* Groups */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-header-group">Група в шапці</Label>
            <select
              id="ps-header-group"
              value={value.headerGroup}
              onChange={(e) => set({ headerGroup: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="">— (основне меню)</option>
              {HEADER_GROUPS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.labelUa}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Використовується як підпис у випадному списку «Ще», коли посилань багато.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-footer-group">Група у футері</Label>
            <select
              id="ps-footer-group"
              value={value.footerGroup}
              onChange={(e) => set({ footerGroup: e.target.value })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <option value="">Інформація (за замовчуванням)</option>
              {FOOTER_GROUPS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.labelUa}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Колонка футера, де показувати сторінку.</p>
          </div>
        </div>

        {/* Nav labels */}
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-foreground">Назва в меню (необов&apos;язково)</p>
          <p className="text-xs text-muted-foreground">
            Якщо порожньо — використовується заголовок сторінки.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="ps-nav-ua">Назва меню (UA)</Label>
              <Input
                id="ps-nav-ua"
                value={value.navLabelUa}
                onChange={(e) => set({ navLabelUa: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ps-nav-ru">Назва меню (RU)</Label>
              <Input
                id="ps-nav-ru"
                value={value.navLabelRu}
                onChange={(e) => set({ navLabelRu: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ps-nav-en">Назва меню (EN)</Label>
              <Input
                id="ps-nav-en"
                value={value.navLabelEn}
                onChange={(e) => set({ navLabelEn: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Presentation */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-sort">Порядок сортування</Label>
            <Input
              id="ps-sort"
              type="number"
              value={Number.isFinite(value.sortOrder) ? value.sortOrder : 0}
              onChange={(e) => set({ sortOrder: Number.parseInt(e.target.value, 10) || 0 })}
            />
            <p className="text-xs text-muted-foreground">Менше число — вище в списку.</p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-type">Тип сторінки</Label>
            <select
              id="ps-type"
              value={value.pageType}
              onChange={(e) => set({ pageType: e.target.value as PageTypeValue })}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {PAGE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ps-cover">Обкладинка (необов&apos;язково)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="ps-cover"
                value={value.coverImage}
                onChange={(e) => set({ coverImage: e.target.value })}
                placeholder="https://…"
              />
              <MediaPicker value={value.coverImage} onChange={(url) => set({ coverImage: url })} />
            </div>
            {value.coverImage ? (
              <div className="relative mt-1 h-32 w-full max-w-xs overflow-hidden rounded-md border border-border">
                <Image
                  src={value.coverImage || "/placeholder.svg"}
                  alt="Обкладинка сторінки"
                  fill
                  sizes="320px"
                  className="object-cover"
                />
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
