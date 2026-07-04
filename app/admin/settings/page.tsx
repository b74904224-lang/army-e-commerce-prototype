"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Loader2, Save } from "lucide-react"
import {
  adminGetSettings,
  adminUpdateSettings,
  type AdminSiteSettings,
} from "@/lib/admin-api"

type Field = { key: keyof AdminSiteSettings; label: string; placeholder?: string; type?: string }

const CONTACT_FIELDS: Field[] = [
  { key: "phone", label: "Телефон", placeholder: "+380 ..." },
  { key: "email", label: "Email", type: "email", placeholder: "info@example.com" },
]

const ADDRESS_FIELDS: Field[] = [
  { key: "addressUa", label: "Адреса (UA)" },
  { key: "addressRu", label: "Адреса (RU)" },
  { key: "addressEn", label: "Адреса (EN)" },
  { key: "workingHoursUa", label: "Графік роботи (UA)" },
  { key: "workingHoursRu", label: "Графік роботи (RU)" },
  { key: "workingHoursEn", label: "Графік роботи (EN)" },
]

const SOCIAL_FIELDS: Field[] = [
  { key: "instagramUrl", label: "Instagram URL", placeholder: "https://instagram.com/..." },
  { key: "facebookUrl", label: "Facebook URL", placeholder: "https://facebook.com/..." },
  { key: "telegramUrl", label: "Telegram URL", placeholder: "https://t.me/..." },
  { key: "tiktokUrl", label: "TikTok URL", placeholder: "https://tiktok.com/@..." },
]

const BRAND_FIELDS: Field[] = [
  { key: "logoUrl", label: "Логотип (URL)", placeholder: "/images/logo.png" },
  { key: "faviconUrl", label: "Favicon (URL)", placeholder: "/favicon.ico" },
]

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<AdminSiteSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    adminGetSettings()
      .then((s) => {
        if (active) setSettings(s)
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Не вдалося завантажити налаштування.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function update(key: keyof AdminSiteSettings, value: string) {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev))
    setSaved(false)
  }

  async function handleSave() {
    if (!settings) return
    setSaving(true)
    setError(null)
    try {
      const updated = await adminUpdateSettings(settings)
      setSettings(updated)
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти налаштування.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {error ?? "Налаштування недоступні. Перевірте підключення до бази даних."}
      </div>
    )
  }

  function renderFields(fields: Field[]) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className="flex flex-col gap-2">
            <Label htmlFor={f.key}>{f.label}</Label>
            <Input
              id={f.key}
              type={f.type ?? "text"}
              value={settings![f.key] ?? ""}
              placeholder={f.placeholder}
              onChange={(e) => update(f.key, e.target.value)}
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Налаштування сайту</h1>
          <p className="text-sm text-muted-foreground">
            Контакти, адреса та соцмережі. Зміни одразу застосовуються у шапці, футері та на сторінці контактів.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Зберегти
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      {saved && !error && (
        <div className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm text-foreground">
          Налаштування збережено.
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Контакти</CardTitle>
        </CardHeader>
        <CardContent>{renderFields(CONTACT_FIELDS)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Адреса та графік</CardTitle>
        </CardHeader>
        <CardContent>{renderFields(ADDRESS_FIELDS)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Соцмережі</CardTitle>
        </CardHeader>
        <CardContent>{renderFields(SOCIAL_FIELDS)}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Брендинг</CardTitle>
        </CardHeader>
        <CardContent>{renderFields(BRAND_FIELDS)}</CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Зберегти
        </Button>
      </div>
    </div>
  )
}
