"use client"

// Public renderer for a manager-created CMS page. Receives the full localized
// payload from the server and picks the copy for the currently selected
// language. Content is rendered SAFELY: plain text split into paragraphs with
// preserved line breaks (whitespace-pre-line) — never raw/dangerous HTML.

import { useStore } from "@/lib/store-context"
import { routes } from "@/lib/site-routes"
import type { PublicPage } from "@/lib/pages-server"
import { PageBlockRenderer } from "@/components/page-block-renderer"
import Link from "next/link"
import Image from "next/image"
import { ChevronRight } from "lucide-react"

const homeLabel = { ua: "Головна", ru: "Главная", en: "Home" }

function pick(page: PublicPage, lang: "ua" | "ru" | "en") {
  const title = lang === "ua" ? page.titleUa : lang === "ru" ? page.titleRu : page.titleEn
  const content = lang === "ua" ? page.contentUa : lang === "ru" ? page.contentRu : page.contentEn
  return { title, content }
}

export function CmsPageView({ page }: { page: PublicPage }) {
  const { language } = useStore()

  // Fall back across languages so a page is never blank if one locale is empty.
  const primary = pick(page, language)
  const fallback = pick(page, "ua")
  const title = primary.title.trim() || fallback.title.trim() || page.slug
  const body = primary.content.trim() || fallback.content.trim()

  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  const isLanding = page.pageType === "LANDING"

  // Prefer the block builder when the page has any enabled blocks; otherwise
  // render the legacy plain-text content. This keeps older text-only pages
  // working untouched.
  const activeBlocks = (page.blocks ?? []).filter((b) => b.enabled)
  const hasBlocks = activeBlocks.length > 0

  return (
    <div className="min-h-screen bg-background py-8 sm:py-12">
      <div className={`mx-auto px-4 sm:px-6 lg:px-8 ${isLanding ? "max-w-5xl" : "max-w-3xl"}`}>
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link href={routes.home} className="hover:text-foreground transition-colors">
                {homeLabel[language]}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="w-4 h-4" />
            </li>
            <li className="text-foreground font-medium">{title}</li>
          </ol>
        </nav>

        {page.coverImage ? (
          <div className="relative mb-8 aspect-[16/6] w-full overflow-hidden rounded-lg bg-muted">
            <Image
              src={page.coverImage || "/placeholder.svg"}
              alt={title}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 1024px"
              priority
            />
          </div>
        ) : null}

        <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-6 tracking-tight text-balance">
          {title}
        </h1>

        {hasBlocks ? (
          <PageBlockRenderer blocks={activeBlocks} />
        ) : paragraphs.length > 0 ? (
          <div className="space-y-3">
            {paragraphs.map((paragraph, i) => (
              <p key={i} className="text-muted-foreground leading-relaxed text-pretty whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
