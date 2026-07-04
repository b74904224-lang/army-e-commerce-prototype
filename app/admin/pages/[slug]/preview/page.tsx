"use client"

// Admin-only live preview of a CMS page — including DRAFT / ARCHIVED pages that
// are not yet visible on the public site. Fetches the page through the admin
// API and renders it with the exact same public component (CmsPageView), so
// what managers see here matches the live result once published.

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { adminGetPage, type AdminSitePage } from "@/lib/admin-api"
import { ApiError } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CmsPageView } from "@/components/cms-page-view"
import type { PublicPage } from "@/lib/pages-server"
import { ArrowLeft } from "lucide-react"

const STATUS_LABEL: Record<AdminSitePage["status"], string> = {
  PUBLISHED: "Опубліковано",
  DRAFT: "Чернетка",
  ARCHIVED: "В архіві",
}

// AdminSitePage is a superset of PublicPage, so the shared public view can
// render it directly for preview.
function toPublicPage(p: AdminSitePage): PublicPage {
  return p as unknown as PublicPage
}

export default function PagePreviewRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const [page, setPage] = useState<AdminSitePage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const p = await adminGetPage(slug)
        if (!cancelled) setPage(p)
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Не вдалося завантажити сторінку.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [slug])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/admin/pages/${slug}`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            До редактора
          </Link>
        </Button>
        {page ? <Badge variant="secondary">Попередній перегляд · {STATUS_LABEL[page.status]}</Badge> : null}
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : page ? (
        <div className="overflow-hidden rounded-lg border border-border">
          <CmsPageView page={toPublicPage(page)} />
        </div>
      ) : null}
    </div>
  )
}
