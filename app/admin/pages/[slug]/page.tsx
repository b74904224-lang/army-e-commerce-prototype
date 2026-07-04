"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { adminGetPage, adminUpdatePage, adminDeletePage, type AdminSitePage } from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SeoFields, type SeoValues, seoToPayload, seoFromRecord } from "@/components/admin/seo-fields"
import { PageSettingsFields, type PageSettingsValues } from "@/components/admin/page-settings-fields"
import { ArrowLeft, Save, Trash2 } from "lucide-react"

export default function EditPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const router = useRouter()

  const [page, setPage] = useState<AdminSitePage | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [titleUa, setTitleUa] = useState("")
  const [titleRu, setTitleRu] = useState("")
  const [titleEn, setTitleEn] = useState("")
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
  const [deleting, setDeleting] = useState(false)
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
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setLoadError(null)
      try {
        const p = await adminGetPage(slug)
        if (cancelled) return
        setPage(p)
        setTitleUa(p.titleUa)
        setTitleRu(p.titleRu)
        setTitleEn(p.titleEn)
        setContentUa(p.contentUa)
        setContentRu(p.contentRu)
        setContentEn(p.contentEn)
        setSettings({
          isActive: p.isActive,
          showInHeader: p.showInHeader,
          showInFooter: p.showInFooter,
          showInMobileMenu: p.showInMobileMenu,
          showInQuickLinks: p.showInQuickLinks,
          headerGroup: p.headerGroup ?? "",
          footerGroup: p.footerGroup ?? "",
          navLabelUa: p.navLabelUa ?? "",
          navLabelRu: p.navLabelRu ?? "",
          navLabelEn: p.navLabelEn ?? "",
          sortOrder: p.sortOrder,
          coverImage: p.coverImage ?? "",
          pageType: p.pageType,
        })
        setSeo(seoFromRecord(p))
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof ApiError ? err.message : "Не вдалося завантажити сторінку.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [slug])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSaving(true)
    try {
      await adminUpdatePage(slug, {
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
      setSuccess("Сторінку збережено.")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не вдалося зберегти сторінку.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!page) return
    const hard = !page.isSystem
    const confirmMsg = hard
      ? `Видалити сторінку «${page.titleUa || slug}» назавжди? Цю дію не можна скасувати.`
      : `Сховати системну сторінку «${page.titleUa || slug}»? Її можна буде знову увімкнути пізніше.`
    if (!window.confirm(confirmMsg)) return

    setError(null)
    setSuccess(null)
    setDeleting(true)
    try {
      await adminDeletePage(slug, { hard })
      router.push("/admin/pages")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не вдалося видалити сторінку.")
      setDeleting(false)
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
        <h1 className="text-2xl font-semibold text-foreground">
          Сторінка: {page?.titleUa ?? slug}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Слаг: <span className="font-mono">/{slug}</span>. Залиште контент порожнім, щоб на сайті
          показувався вбудований текст за замовчуванням.
        </p>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : loadError ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {loadError}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error ? (
            <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {success ? (
            <p className="rounded-md bg-primary/10 px-4 py-3 text-sm text-primary" role="status">
              {success}
            </p>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Заголовки</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="titleUa">Заголовок (UA)</Label>
                <Input id="titleUa" value={titleUa} onChange={(e) => setTitleUa(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="titleRu">Заголовок (RU)</Label>
                <Input id="titleRu" value={titleRu} onChange={(e) => setTitleRu(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="titleEn">Заголовок (EN)</Label>
                <Input id="titleEn" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Контент</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-xs text-muted-foreground">
                Кожен абзац з нового рядка. Порожні поля означають «використати вбудований текст».
              </p>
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

          <PageSettingsFields value={settings} onChange={setSettings} slug={slug} />

          <SeoFields value={seo} onChange={setSeo} idPrefix="page-seo" />

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Збереження…" : "Зберегти"}
            </Button>
            <Button asChild type="button" variant="outline" className="bg-transparent">
              <Link href={`/${slug}`} target="_blank" rel="noopener noreferrer">
                Переглянути сторінку
              </Link>
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="ml-auto"
              disabled={deleting}
              onClick={handleDelete}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {deleting ? "Видалення…" : page?.isSystem ? "Сховати сторінку" : "Видалити сторінку"}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
