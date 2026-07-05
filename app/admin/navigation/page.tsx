"use client"

import useSWR from "swr"
import { useMemo, useState } from "react"
import {
  adminGetNavigation,
  adminCreateNavigationItem,
  adminUpdateNavigationItem,
  adminDeleteNavigationItem,
  type AdminNavigationItem,
  type NavPlacement,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Loader2, Plus, Pencil, Trash2, ArrowUp, ArrowDown, ExternalLink } from "lucide-react"

const PLACEMENTS: { value: NavPlacement; label: string }[] = [
  { value: "HEADER", label: "Верхнє меню" },
  { value: "FOOTER", label: "Підвал" },
  { value: "MOBILE", label: "Мобільне меню" },
  { value: "QUICK_LINKS", label: "Швидкі посилання" },
]

type Draft = {
  id?: string
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  placement: NavPlacement
  isActive: boolean
  openInNewTab: boolean
}

const emptyDraft = (placement: NavPlacement): Draft => ({
  labelUa: "",
  labelRu: "",
  labelEn: "",
  url: "",
  placement,
  isActive: true,
  openInNewTab: false,
})

export default function AdminNavigationPage() {
  const { data, error, isLoading, mutate } = useSWR("admin-navigation", () => adminGetNavigation(), {
    revalidateOnFocus: false,
  })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const items = data ?? []
  const grouped = useMemo(() => {
    const map: Record<NavPlacement, AdminNavigationItem[]> = {
      HEADER: [],
      FOOTER: [],
      MOBILE: [],
      QUICK_LINKS: [],
    }
    for (const item of items) {
      if (map[item.placement]) map[item.placement].push(item)
    }
    for (const key of Object.keys(map) as NavPlacement[]) {
      map[key].sort((a, b) => a.sortOrder - b.sortOrder)
    }
    return map
  }, [items])

  async function move(item: AdminNavigationItem, dir: -1 | 1) {
    const siblings = grouped[item.placement]
    const idx = siblings.findIndex((s) => s.id === item.id)
    const swapIdx = idx + dir
    if (swapIdx < 0 || swapIdx >= siblings.length) return
    const other = siblings[swapIdx]
    setBusyId(item.id)
    setActionError(null)
    try {
      await Promise.all([
        adminUpdateNavigationItem(item.id, { sortOrder: other.sortOrder }),
        adminUpdateNavigationItem(other.id, { sortOrder: item.sortOrder }),
      ])
      await mutate()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Не вдалося змінити порядок.")
    } finally {
      setBusyId(null)
    }
  }

  async function toggleActive(item: AdminNavigationItem) {
    setBusyId(item.id)
    setActionError(null)
    try {
      await adminUpdateNavigationItem(item.id, { isActive: !item.isActive })
      await mutate()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Не вдалося оновити.")
    } finally {
      setBusyId(null)
    }
  }

  async function remove(item: AdminNavigationItem) {
    if (!confirm(`Видалити пункт меню «${item.labelUa}»?`)) return
    setBusyId(item.id)
    setActionError(null)
    try {
      await adminDeleteNavigationItem(item.id)
      await mutate()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Не вдалося видалити.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Конструктор меню</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Додавайте власні посилання у верхнє меню, підвал, мобільне меню та швидкі посилання. Системні розділи
          (каталог, кошик тощо) завжди відображаються.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити меню. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}
      {actionError ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {isLoading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {PLACEMENTS.map(({ value, label }) => {
            const list = grouped[value]
            return (
              <Card key={value}>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
                  <CardTitle className="text-base">{label}</CardTitle>
                  <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => setDraft(emptyDraft(value))}>
                    <Plus className="h-4 w-4" />
                    Додати
                  </Button>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {list.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">Немає власних посилань.</p>
                  ) : (
                    list.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-md border border-border px-3 py-2"
                      >
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-col">
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                              disabled={idx === 0 || busyId === item.id}
                              onClick={() => move(item, -1)}
                              aria-label="Вгору"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                              disabled={idx === list.length - 1 || busyId === item.id}
                              onClick={() => move(item, 1)}
                              aria-label="Вниз"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 truncate text-sm font-medium text-foreground">
                            {item.labelUa}
                            {item.openInNewTab ? <ExternalLink className="h-3 w-3 text-muted-foreground" /> : null}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{item.url}</p>
                        </div>
                        {!item.isActive ? (
                          <Badge variant="secondary" className="shrink-0">
                            Приховано
                          </Badge>
                        ) : null}
                        <div className="flex shrink-0 items-center gap-1">
                          <Switch
                            checked={item.isActive}
                            disabled={busyId === item.id}
                            onCheckedChange={() => toggleActive(item)}
                            aria-label="Активність"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() =>
                              setDraft({
                                id: item.id,
                                labelUa: item.labelUa,
                                labelRu: item.labelRu,
                                labelEn: item.labelEn,
                                url: item.url,
                                placement: item.placement,
                                isActive: item.isActive,
                                openInNewTab: item.openInNewTab,
                              })
                            }
                            aria-label="Редагувати"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            disabled={busyId === item.id}
                            onClick={() => remove(item)}
                            aria-label="Видалити"
                          >
                            {busyId === item.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <NavItemDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={async () => {
          await mutate()
          setDraft(null)
        }}
      />
    </div>
  )
}

function NavItemDialog({
  draft,
  onClose,
  onSaved,
}: {
  draft: Draft | null
  onClose: () => void
  onSaved: () => void
}) {
  const [local, setLocal] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [lastKey, setLastKey] = useState<string | null>(null)

  const key = draft ? (draft.id ?? `new-${draft.placement}`) : null
  if (draft && key !== lastKey) {
    setLastKey(key)
    setLocal({ ...draft })
    setErr(null)
  }

  async function save() {
    if (!local) return
    if (!local.labelUa.trim() || !local.url.trim()) {
      setErr("Заповніть назву (UA) та URL.")
      return
    }
    setSaving(true)
    setErr(null)
    const payload = {
      labelUa: local.labelUa.trim(),
      labelRu: local.labelRu.trim() || local.labelUa.trim(),
      labelEn: local.labelEn.trim() || local.labelUa.trim(),
      url: local.url.trim(),
      placement: local.placement,
      isActive: local.isActive,
      openInNewTab: local.openInNewTab,
    }
    try {
      if (local.id) {
        await adminUpdateNavigationItem(local.id, payload)
      } else {
        await adminCreateNavigationItem(payload)
      }
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не вдалося зберегти.")
    } finally {
      setSaving(false)
    }
  }

  function set<K extends keyof Draft>(field: K, value: Draft[K]) {
    setLocal((prev) => (prev ? { ...prev, [field]: value } : prev))
  }

  return (
    <Dialog open={draft !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{local?.id ? "Редагувати посилання" : "Нове посилання"}</DialogTitle>
        </DialogHeader>
        {local ? (
          <div className="flex flex-col gap-4">
            {err ? <p className="text-sm text-destructive">{err}</p> : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="labelUa">Назва (UA)</Label>
              <Input id="labelUa" value={local.labelUa} onChange={(e) => set("labelUa", e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="labelRu">Назва (RU)</Label>
                <Input id="labelRu" value={local.labelRu} onChange={(e) => set("labelRu", e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="labelEn">Назва (EN)</Label>
                <Input id="labelEn" value={local.labelEn} onChange={(e) => set("labelEn", e.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="url">URL</Label>
              <Input
                id="url"
                value={local.url}
                onChange={(e) => set("url", e.target.value)}
                placeholder="/pages/about або https://…"
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="openNewTab" className="cursor-pointer">
                Відкривати в новій вкладці
              </Label>
              <Switch
                id="openNewTab"
                checked={local.openInNewTab}
                onCheckedChange={(v) => set("openInNewTab", v)}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="isActive" className="cursor-pointer">
                Активне
              </Label>
              <Switch id="isActive" checked={local.isActive} onCheckedChange={(v) => set("isActive", v)} />
            </div>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Скасувати
          </Button>
          <Button type="button" onClick={save} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Зберегти
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
