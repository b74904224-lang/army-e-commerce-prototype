// CMS Phase 4 — shared page-block types + helpers for the storefront + admin.
//
// This MIRRORS the authoritative definition + sanitizer in
// server/src/store/pages.ts (PageBlock / sanitizeBlocks). Keep the two in sync.
// Rendering is always SAFE: only known fields are ever read, and text is shown
// as plain text (never raw HTML), so there is no script-injection surface.

export type Lang = "ua" | "ru" | "en"

export type BlockType =
  | "heading"
  | "text"
  | "image"
  | "button"
  | "faq"
  | "benefits"
  | "productGrid"

export interface BaseBlock {
  id: string
  type: BlockType
  enabled: boolean
}

export interface HeadingBlock extends BaseBlock {
  type: "heading"
  textUa: string
  textRu: string
  textEn: string
  level: "h1" | "h2" | "h3"
  align: "left" | "center"
}

export interface TextBlock extends BaseBlock {
  type: "text"
  textUa: string
  textRu: string
  textEn: string
  align: "left" | "center"
}

export interface ImageBlock extends BaseBlock {
  type: "image"
  imageUrl: string
  altUa: string
  altRu: string
  altEn: string
  captionUa: string
  captionRu: string
  captionEn: string
}

export interface ButtonBlock extends BaseBlock {
  type: "button"
  labelUa: string
  labelRu: string
  labelEn: string
  url: string
  style: "primary" | "secondary"
}

export interface FaqBlock extends BaseBlock {
  type: "faq"
  questionUa: string
  questionRu: string
  questionEn: string
  answerUa: string
  answerRu: string
  answerEn: string
}

export interface BenefitItem {
  titleUa: string
  titleRu: string
  titleEn: string
  textUa: string
  textRu: string
  textEn: string
  icon: string
}

export interface BenefitsBlock extends BaseBlock {
  type: "benefits"
  titleUa: string
  titleRu: string
  titleEn: string
  items: BenefitItem[]
}

export interface ProductGridBlock extends BaseBlock {
  type: "productGrid"
  titleUa: string
  titleRu: string
  titleEn: string
  productSlugs: string[]
  categorySlug: string
  limit: number | null
}

export type PageBlock =
  | HeadingBlock
  | TextBlock
  | ImageBlock
  | ButtonBlock
  | FaqBlock
  | BenefitsBlock
  | ProductGridBlock

/** Generates a short, stable-enough client id for a new block or item. */
export function newBlockId(): string {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

/** Picks the localized value of a `<field><Lang>` triple, falling back to UA. */
export function pickField(
  obj: object,
  field: string,
  lang: Lang,
): string {
  const rec = obj as Record<string, unknown>
  const suffix = lang === "ua" ? "Ua" : lang === "ru" ? "Ru" : "En"
  const value = rec[`${field}${suffix}`]
  const ua = rec[`${field}Ua`]
  const primary = typeof value === "string" ? value.trim() : ""
  const fallback = typeof ua === "string" ? ua.trim() : ""
  return primary || fallback
}

/** True when a coerced array of blocks contains at least one enabled block. */
export function hasRenderableBlocks(blocks: PageBlock[] | null | undefined): boolean {
  return Boolean(blocks && blocks.some((b) => b.enabled))
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  heading: "Заголовок",
  text: "Текст",
  image: "Зображення",
  button: "Кнопка",
  faq: "Питання-відповідь",
  benefits: "Переваги / список",
  productGrid: "Сітка товарів",
}

const emptyBenefitItem = (): BenefitItem => ({
  titleUa: "",
  titleRu: "",
  titleEn: "",
  textUa: "",
  textRu: "",
  textEn: "",
  icon: "",
})

export { emptyBenefitItem }

/** Creates a new, empty block of the requested type with safe defaults. */
export function createBlock(type: BlockType): PageBlock {
  const base = { id: newBlockId(), enabled: true }
  switch (type) {
    case "heading":
      return { ...base, type, textUa: "", textRu: "", textEn: "", level: "h2", align: "left" }
    case "text":
      return { ...base, type, textUa: "", textRu: "", textEn: "", align: "left" }
    case "image":
      return {
        ...base, type, imageUrl: "",
        altUa: "", altRu: "", altEn: "",
        captionUa: "", captionRu: "", captionEn: "",
      }
    case "button":
      return { ...base, type, labelUa: "", labelRu: "", labelEn: "", url: "", style: "primary" }
    case "faq":
      return {
        ...base, type,
        questionUa: "", questionRu: "", questionEn: "",
        answerUa: "", answerRu: "", answerEn: "",
      }
    case "benefits":
      return { ...base, type, titleUa: "", titleRu: "", titleEn: "", items: [emptyBenefitItem()] }
    case "productGrid":
      return {
        ...base, type,
        titleUa: "", titleRu: "", titleEn: "",
        productSlugs: [], categorySlug: "", limit: null,
      }
  }
}
