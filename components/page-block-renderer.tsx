"use client"

// Safe public renderer for CMS page blocks (CMS Phase 4).
//
// Every block is rendered from KNOWN fields only, as plain text / typed
// attributes — never raw/dangerous HTML and never script execution. Text with
// line breaks uses `whitespace-pre-line`. Disabled blocks are skipped.

import Image from "next/image"
import Link from "next/link"
import {
  Award, BadgeCheck, Check, Clock, Heart, Package, Shield, ShieldCheck,
  ShoppingBag, Sparkles, Star, Target, ThumbsUp, Truck, Zap,
  type LucideIcon,
} from "lucide-react"
import { useStore, type Product } from "@/lib/store-context"
import { useProducts } from "@/lib/use-products"
import { formatPrice } from "@/lib/catalog"
import { routes } from "@/lib/site-routes"
import { pickField, type Lang, type PageBlock, type ProductGridBlock } from "@/lib/page-blocks"

// Small curated icon set for the benefits block. Unknown / empty => Check.
const ICONS: Record<string, LucideIcon> = {
  award: Award,
  badge: BadgeCheck,
  check: Check,
  clock: Clock,
  heart: Heart,
  package: Package,
  shield: Shield,
  shieldcheck: ShieldCheck,
  sparkles: Sparkles,
  star: Star,
  target: Target,
  thumbsup: ThumbsUp,
  truck: Truck,
  zap: Zap,
}

function iconFor(name: string): LucideIcon {
  return ICONS[name.trim().toLowerCase().replace(/[\s_-]/g, "")] ?? Check
}

export function PageBlockRenderer({ blocks }: { blocks: PageBlock[] }) {
  const { language } = useStore()
  const visible = blocks.filter((b) => b.enabled)
  if (visible.length === 0) return null

  return (
    <div className="flex flex-col gap-8">
      {visible.map((block) => (
        <BlockView key={block.id} block={block} lang={language} />
      ))}
    </div>
  )
}

function BlockView({ block, lang }: { block: PageBlock; lang: Lang }) {
  switch (block.type) {
    case "heading": {
      const text = pickField(block, "text", lang)
      if (!text) return null
      const alignClass = block.align === "center" ? "text-center" : "text-left"
      const cls =
        block.level === "h1"
          ? "text-3xl sm:text-4xl font-bold tracking-tight text-balance"
          : block.level === "h2"
            ? "text-2xl sm:text-3xl font-bold tracking-tight text-balance"
            : "text-xl sm:text-2xl font-semibold tracking-tight text-balance"
      const Tag = block.level
      return <Tag className={`text-foreground ${cls} ${alignClass}`}>{text}</Tag>
    }

    case "text": {
      const body = pickField(block, "text", lang)
      if (!body) return null
      const alignClass = block.align === "center" ? "text-center" : "text-left"
      const paragraphs = body
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
      return (
        <div className={`space-y-3 ${alignClass}`}>
          {paragraphs.map((p, i) => (
            <p key={i} className="text-muted-foreground leading-relaxed text-pretty whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
      )
    }

    case "image": {
      if (!block.imageUrl) return null
      const alt = pickField(block, "alt", lang)
      const caption = pickField(block, "caption", lang)
      return (
        <figure className="flex flex-col gap-2">
          <div className="relative w-full overflow-hidden rounded-lg bg-muted">
            {/* Unoptimized keeps arbitrary external/admin-uploaded URLs working
                without configuring remotePatterns for every host. */}
            <Image
              src={block.imageUrl || "/placeholder.svg"}
              alt={alt}
              width={1024}
              height={576}
              unoptimized
              className="h-auto w-full object-cover"
            />
          </div>
          {caption ? (
            <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
          ) : null}
        </figure>
      )
    }

    case "button": {
      const label = pickField(block, "label", lang)
      const url = block.url.trim()
      if (!label || !url) return null
      const isExternal = /^https?:\/\//i.test(url)
      const styleClass =
        block.style === "secondary"
          ? "border border-input bg-background text-foreground hover:bg-muted"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      const classes = `inline-flex h-11 items-center justify-center rounded-md px-6 text-sm font-medium transition-colors ${styleClass}`
      return (
        <div>
          {isExternal ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className={classes}>
              {label}
            </a>
          ) : (
            <Link href={url.startsWith("/") ? url : `/${url}`} className={classes}>
              {label}
            </Link>
          )}
        </div>
      )
    }

    case "faq": {
      const q = pickField(block, "question", lang)
      const a = pickField(block, "answer", lang)
      if (!q && !a) return null
      return (
        <div className="rounded-lg border border-border bg-card p-5">
          {q ? <h3 className="text-base font-semibold text-foreground">{q}</h3> : null}
          {a ? (
            <p className="mt-2 text-muted-foreground leading-relaxed whitespace-pre-line">{a}</p>
          ) : null}
        </div>
      )
    }

    case "benefits": {
      const title = pickField(block, "title", lang)
      const items = block.items.filter(
        (it) => pickField(it, "title", lang) || pickField(it, "text", lang),
      )
      if (!title && items.length === 0) return null
      return (
        <div className="flex flex-col gap-6">
          {title ? <h2 className="text-2xl font-bold text-foreground text-balance">{title}</h2> : null}
          {items.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((it, i) => {
                const Icon = iconFor(it.icon)
                return (
                  <li key={i} className="flex gap-3 rounded-lg border border-border bg-card p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-medium text-foreground">{pickField(it, "title", lang)}</p>
                      <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                        {pickField(it, "text", lang)}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      )
    }

    case "productGrid":
      return <ProductGridView block={block} lang={lang} />

    default:
      return null
  }
}

// Product grid block: READS the live catalog (never modifies it) and shows a
// compact card grid filtered by explicit slugs and/or category, capped by limit.
function ProductGridView({ block, lang }: { block: ProductGridBlock; lang: Lang }) {
  const { addToCart } = useStore()
  const { products } = useProducts()
  const title = pickField(block, "title", lang)

  let list: Product[] = products
  const slugs = block.productSlugs.map((s) => s.trim()).filter(Boolean)
  if (slugs.length > 0) {
    const order = new Map(slugs.map((s, i) => [s, i]))
    list = products
      .filter((p) => order.has(p.slug))
      .sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0))
  } else if (block.categorySlug.trim()) {
    list = products.filter((p) => p.category === block.categorySlug.trim())
  }
  if (block.limit && block.limit > 0) list = list.slice(0, block.limit)

  if (list.length === 0) return null

  const nameOf = (p: Product) => (lang === "ua" ? p.nameUa : lang === "ru" ? p.nameRu : p.name)

  return (
    <div className="flex flex-col gap-6">
      {title ? <h2 className="text-2xl font-bold text-foreground text-balance">{title}</h2> : null}
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {list.map((product) => (
          <div key={product.id} className="group">
            <Link
              href={routes.product(product.slug)}
              className="relative block aspect-square w-full overflow-hidden bg-muted"
            >
              <img
                src={product.images[0] || "/placeholder.svg"}
                alt={nameOf(product)}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </Link>
            <div className="mt-3 space-y-2">
              <Link href={routes.product(product.slug)} className="block">
                <h3 className="line-clamp-2 text-sm font-medium text-foreground transition-colors hover:text-primary">
                  {nameOf(product)}
                </h3>
              </Link>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{formatPrice(product.price, lang)}</span>
                <button
                  type="button"
                  onClick={() => addToCart(product)}
                  className="bg-primary p-2 text-primary-foreground transition-colors hover:bg-primary/90"
                  aria-label="В кошик"
                >
                  <ShoppingBag className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
