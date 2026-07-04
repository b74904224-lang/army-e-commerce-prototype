"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { adminGetPage, adminUpdatePage, type AdminSitePage } from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SeoFields, type SeoValues, seoToPayload, seoFromRecord } from "@/components/admin/seo-fields"
import { ArrowLeft, Save } from "lucide-react"

export default function EditPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)

  const [page, setPage] = useState<AdminSitePage | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [titleUa, setTitleUa] = useState("")
  const [titleRu, setTitleRu] = useState("")
  const [titleEn, setTitleEn] = useState("")
  const [contentUa, setContentUa] = useState("")
  const [contentRu, setContentRu] = useState("")
  const [contentEn, setContentEn] = useState("")
  const [isActive, setIsActive] = useState(true)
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
        setIsActive(p.isActive)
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
        isActive,
        ...seoToPayload(seo),
      })
      setSuccess("Сторінку збережено.")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не вдалося зберегти сторінку.")
    } finally {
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
              <div className="flex items-center gap-3">
                <Switch id="isActive" checked={isActive} onCheckedChange={setIsActive} />
                <Label htmlFor="isActive">Активна (показувати свій текст на сайті)</Label>
              </div>
            </CardContent>
          </Card>

          <SeoFields value={seo} onChange={setSeo} idPrefix="page-seo" />

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Збереження…" : "Зберегти"}
            </Button>
            <Button asChild type="button" variant="outline" className="bg-transparent">
              <Link href={`/${slug}`} target="_blank" rel="noopener noreferrer">
                Переглянути сторінку
              </Link>
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
