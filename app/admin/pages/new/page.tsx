"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { adminCreatePage } from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { slugify, validateSlug } from "@/lib/reserved-routes"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SeoFields, type SeoValues, seoToPayload } from "@/components/admin/seo-fields"
import { PageSettingsFields, type PageSettingsValues } from "@/components/admin/page-settings-fields"
import { ArrowLeft, Save } from "lucide-react"

export default function NewPageRoute() {
  const router = useRouter()

  const [titleUa, setTitleUa] = useState("")
  const [titleRu, setTitleRu] = useState("")
  const [titleEn, setTitleEn] = useState("")
  const [slug, setSlug] = useState("")
  const [slugTouched, setSlugTouched] = useState(false)
  const [contentUa, setContentUa] = useState("")
  const [contentRu, setContentRu] = useState("")
  const [contentEn, setContentEn] = useState("")
  const [settings, setSettings] = useState<PageSettingsValues>({
    isActive: true,
    showInHeader: false,
    showInFooter: false,
    showInMobileMenu: false,
    showInQuickLinks: false,
    headerGroup: "",
    footerGroup: "",
    navLabelUa: "",
    navLabelRu: "",
    navLabelEn: "",
    sortOrder: 0,
    coverImage: "",
    pageType: "DEFAULT",
  })
  const [seo, setSeo] = useState<SeoValues>({
    metaTitleUa: "",
    metaTitleRu: "",
    metaTitleEn: "",
    metaDescriptionUa: "",
    metaDescriptionRu: "",
    metaDescriptionEn: "",
  })

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-derive the slug from the UA title until the user edits it manually.
  const effectiveSlug = slugTouched ? slug : slugify(titleUa)
  // Full validation message (required / reserved / invalid chars) for feedback.
  const slugValidationError = useMemo(
    () => (effectiveSlug.length > 0 ? validateSlug(effectiveSlug) : null),
    [effectiveSlug],
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const finalSlug = effectiveSlug.trim()
    if (!titleUa.trim()) return setError("Вкажіть заголовок українською.")
    if (!finalSlug) return setError("Вкажіть URL-слаг сторінки.")
    const slugErr = validateSlug(finalSlug)
    if (slugErr) return setError(slugErr)

    setSaving(true)
    try {
      await adminCreatePage({
        slug: finalSlug,
        titleUa: titleUa.trim(),
        titleRu: titleRu.trim() || titleUa.trim(),
        titleEn: titleEn.trim() || titleUa.trim(),
        contentUa,
        contentRu,
        contentEn,
        isActive: settings.isActive,
        showInHeader: settings.showInHeader,
        showInFooter: settings.showInFooter,
        showInMobileMenu: settings.showInMobileMenu,
        showInQuickLinks: settings.showInQuickLinks,
        headerGroup: settings.headerGroup.trim() || null,
        footerGroup: settings.footerGroup.trim() || null,
        navLabelUa: settings.navLabelUa.trim() || null,
        navLabelRu: settings.navLabelRu.trim() || null,
        navLabelEn: settings.navLabelEn.trim() || null,
        sortOrder: settings.sortOrder,
        coverImage: settings.coverImage.trim() || null,
        pageType: settings.pageType,
        ...seoToPayload(seo),
      })
      router.push(`/admin/pages/${finalSlug}`)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError("Не вдалося створити сторінку.")
      }
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/pages">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            До списку
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-foreground">Нова сторінка</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Створіть власну сторінку (наприклад, «Оптовим клієнтам» чи «Гарантія») та за бажанням
          додайте її в меню сайту.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {error ? (
          <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Заголовки та адреса</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="titleUa">Заголовок (UA)</Label>
              <Input id="titleUa" value={titleUa} onChange={(e) => setTitleUa(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="titleRu">Заголовок (RU)</Label>
              <Input id="titleRu" value={titleRu} onChange={(e) => setTitleRu(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="titleEn">Заголовок (EN)</Label>
              <Input id="titleEn" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2 md:col-span-3">
              <Label htmlFor="slug">URL-слаг</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">/</span>
                <Input
                  id="slug"
                  value={effectiveSlug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    setSlug(slugify(e.target.value))
                  }}
                  placeholder="wholesale"
                  className="font-mono"
                  aria-invalid={Boolean(slugValidationError)}
                />
              </div>
              {slugValidationError ? (
                <p className="text-xs text-destructive">{slugValidationError}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Сторінка буде доступна за адресою{" "}
                  <span className="font-mono">/{effectiveSlug || "…"}</span>.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Контент</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-xs text-muted-foreground">Кожен абзац з нового рядка.</p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="contentUa">Текст (UA)</Label>
              <Textarea id="contentUa" rows={8} value={contentUa} onChange={(e) => setContentUa(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="contentRu">Текст (RU)</Label>
              <Textarea id="contentRu" rows={8} value={contentRu} onChange={(e) => setContentRu(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="contentEn">Текст (EN)</Label>
              <Textarea id="contentEn" rows={8} value={contentEn} onChange={(e) => setContentEn(e.target.value)} />
            </div>
          </CardContent>
        </Card>

        <PageSettingsFields value={settings} onChange={setSettings} slug={effectiveSlug || undefined} />

        <SeoFields value={seo} onChange={setSeo} idPrefix="new-page-seo" />

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving || Boolean(slugValidationError)}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Створення…" : "Створити сторінку"}
          </Button>
        </div>
      </form>
    </div>
  )
}
