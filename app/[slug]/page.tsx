// Public dynamic route for manager-created CMS pages served at root-level URLs
// (e.g. /wholesale, /faq, /partnership). Reserved system routes (/, /catalog,
// /product, /admin, /about, ...) always win because they are concrete file
// routes; this dynamic segment only ever handles unknown single-segment paths.
//
// A missing, inactive, or reserved slug renders a 404 via notFound().

import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { fetchPublicPage } from "@/lib/pages-server"
import { canonical } from "@/lib/site-routes"
import { CmsPageView } from "@/components/cms-page-view"

// Always resolve fresh so admin edits (content, visibility) show without a
// redeploy, and unknown slugs are not statically cached as 404s.
export const dynamic = "force-dynamic"

function firstNonEmpty(...values: (string | null | undefined)[]): string | undefined {
  for (const v of values) {
    if (v && v.trim()) return v.trim()
  }
  return undefined
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const page = await fetchPublicPage(slug)
  if (!page) return { title: "Сторінку не знайдено" }

  const title =
    firstNonEmpty(page.metaTitleUa, page.metaTitleRu, page.metaTitleEn, page.titleUa, page.titleRu, page.titleEn) ??
    slug
  const description = firstNonEmpty(
    page.metaDescriptionUa,
    page.metaDescriptionRu,
    page.metaDescriptionEn,
    page.contentUa,
    page.contentRu,
    page.contentEn,
  )?.slice(0, 300)

  return {
    title,
    description,
    alternates: { canonical: canonical(`/${page.slug}`) },
    openGraph: {
      title,
      description,
      url: canonical(`/${page.slug}`),
      images: page.coverImage ? [{ url: page.coverImage }] : undefined,
    },
  }
}

export default async function CmsPageRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = await fetchPublicPage(slug)
  if (!page) notFound()
  return <CmsPageView page={page} />
}
