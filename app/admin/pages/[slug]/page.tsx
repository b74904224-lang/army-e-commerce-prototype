"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  adminGetPage, adminUpdatePage, adminDeletePage,
  adminPublishPage, adminUnpublishPage, adminArchivePage,
  type AdminSitePage,
} from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { SeoFields, type SeoValues, seoToPayload, seoFromRecord } from "@/components/admin/seo-fields"
import { PageSettingsFields, type PageSettingsValues } from "@/components/admin/page-settings-fields"
import { PageBlocksEditor } from "@/components/admin/pages/page-blocks-editor"
import { PageVersionHistory } from "@/components/admin/pages/page-version-history"
import type { PageBlock } from "@/lib/page-blocks"
import { ArrowLeft, Save, Trash2, Eye, EyeOff, Archive } from "lucide-react"

type PageStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED"

const STATUS_META: Record<PageStatus, { label: string; variant: "default" | "secondary" | "outline" }> = {
  PUBLISHED: { label: "Опубліковано", variant: "default" },
  DRAFT: { label: "Чернетка", variant: "secondary" },
  ARCHIVED: { label: "В архіві", variant: "outline" },
}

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
  const [blocks, setBlocks] = useState<PageBlock[]>([])
  const [status, setStatus] = useState<PageStatus>("PUBLISHED")
  const [lifecycleBusy, setLifecycleBusy] = useState(false)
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

  // Applies a fetched page record to all form fields. Reused by initial load and
  // after restoring a previous version.
  function applyPage(p: AdminSitePage) {
    setPage(p)
    setTitleUa(p.titleUa)
    setTitleRu(p.titleRu)
    setTitleEn(p.titleEn)
    setContentUa(p.contentUa)
    setContentRu(p.contentRu)
    setContentEn(p.contentEn)
    setBlocks(Array.isArray(p.blocks) ? p.blocks : [])
    setStatus(p.status ?? "PUBLISHED")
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
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setLoadError(null)
      try {
        const p = await adminGetPage(slug)
        if (cancelled) return
        applyPage(p)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  async function reloadPage() {
    try {
      const p = await adminGetPage(slug)
      applyPage(p)
      setSuccess("Версію відновлено.")
    } catch {
      /* ignore — history card shows its own error */
    }
  }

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
        blocks,
        status,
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

  async function runLifecycle(action: "publish" | "unpublish" | "archive") {
    setError(null)
    setSuccess(null)
    setLifecycleBusy(true)
    try {
      const fn =
        action === "publish" ? adminPublishPage : action === "unpublish" ? adminUnpublishPage : adminArchivePage
      const updated = await fn(slug)
      setStatus(updated.status ?? "PUBLISHED")
      setSettings((s) => ({ ...s, isActive: updated.isActive }))
      setSuccess(
        action === "publish"
          ? "Сторінку опубліковано."
          : action === "unpublish"
            ? "Сторінку знято з публікації (чернетка)."
            : "Сторінку заархівовано.",
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не вдалося змінити статус сторінки.")
    } finally {
      setLifecycleBusy(false)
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
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold text-foreground">
            Сторінка: {page?.titleUa ?? slug}
          </h1>
          <Badge variant={STATUS_META[status].variant}>{STATUS_META[status].label}</Badge>
        </div>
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

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Конструктор блоків</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-xs text-muted-foreground">
                Додайте блоки для багатого макета (заголовки, текст, зображення, кнопки, питання-відповіді,
                переваги, сітка товарів). Якщо блоків немає — показується звичайний текст вище.
              </p>
              <PageBlocksEditor blocks={blocks} onChange={setBlocks} slug={`page-${slug}`} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Публікація</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Поточний статус:</span>
                <Badge variant={STATUS_META[status].variant}>{STATUS_META[status].label}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button" variant="outline" size="sm" className="gap-1 bg-transparent"
                  disabled={lifecycleBusy || status === "PUBLISHED"} onClick={() => runLifecycle("publish")}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" /> Опублікувати
                </Button>
                <Button
                  type="button" variant="outline" size="sm" className="gap-1 bg-transparent"
                  disabled={lifecycleBusy || status === "DRAFT"} onClick={() => runLifecycle("unpublish")}
                >
                  <EyeOff className="h-4 w-4" aria-hidden="true" /> Зняти з публікації
                </Button>
                <Button
                  type="button" variant="outline" size="sm" className="gap-1 bg-transparent"
                  disabled={lifecycleBusy || status === "ARCHIVED"} onClick={() => runLifecycle("archive")}
                >
                  <Archive className="h-4 w-4" aria-hidden="true" /> В архів
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Лише опубліковані сторінки видно відвідувачам і в навігації. Зміни статусу застосовуються одразу.
              </p>
            </CardContent>
          </Card>

          <PageSettingsFields value={settings} onChange={setSettings} slug={slug} />

          <SeoFields value={seo} onChange={setSeo} idPrefix="page-seo" />

          <PageVersionHistory slug={slug} onRestored={reloadPage} />

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Збереження…" : "Зберегти"}
            </Button>
            <Button asChild type="button" variant="outline" className="bg-transparent">
              <Link href={`/admin/pages/${slug}/preview`}>
                <Eye className="h-4 w-4" aria-hidden="true" />
                Попередній перегляд
              </Link>
            </Button>
            <Button asChild type="button" variant="outline" className="bg-transparent">
              <Link href={`/${slug}`} target="_blank" rel="noopener noreferrer">
                Переглянути на сайті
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
