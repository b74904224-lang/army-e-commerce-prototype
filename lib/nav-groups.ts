// Shared navigation-grouping vocabulary for CMS page placement.
//
// The manager assigns each page an optional header/footer "group". The footer
// renders one column per group (with a localized heading); the header uses the
// group only as an optional label inside the "More" dropdown. Everything is
// OPTIONAL: a page with no group falls back to the default "Information" bucket
// in the footer and to the flat list in the header.

export type Lang = "ua" | "ru" | "en"

export interface NavGroup {
  value: string
  labelUa: string
  labelRu: string
  labelEn: string
}

/** Footer column groups. Order here is the column order on the site. */
export const FOOTER_GROUPS: NavGroup[] = [
  { value: "company", labelUa: "Компанія", labelRu: "Компания", labelEn: "Company" },
  { value: "help", labelUa: "Допомога", labelRu: "Помощь", labelEn: "Help" },
  { value: "legal", labelUa: "Правова інформація", labelRu: "Правовая информация", labelEn: "Legal" },
  { value: "catalog", labelUa: "Каталог", labelRu: "Каталог", labelEn: "Catalog" },
  { value: "other", labelUa: "Інше", labelRu: "Другое", labelEn: "Other" },
]

/** Default footer bucket for pages without a group. */
export const DEFAULT_FOOTER_GROUP: NavGroup = {
  value: "",
  labelUa: "Інформація",
  labelRu: "Информация",
  labelEn: "Information",
}

/** Optional header groups (used as sub-labels in the "More" dropdown). */
export const HEADER_GROUPS: NavGroup[] = [
  { value: "main", labelUa: "Головне", labelRu: "Главное", labelEn: "Main" },
  { value: "info", labelUa: "Інформація", labelRu: "Информация", labelEn: "Info" },
  { value: "shop", labelUa: "Покупки", labelRu: "Покупки", labelEn: "Shop" },
]

function localized(group: NavGroup, lang: Lang): string {
  return lang === "ua" ? group.labelUa : lang === "ru" ? group.labelRu : group.labelEn
}

/** Localized heading for a footer group value (falls back to the default bucket). */
export function footerGroupLabel(value: string | null | undefined, lang: Lang): string {
  const g = FOOTER_GROUPS.find((x) => x.value === (value ?? "").trim())
  return localized(g ?? DEFAULT_FOOTER_GROUP, lang)
}

/** Normalized footer group key ("" = default bucket) for grouping/sorting. */
export function footerGroupKey(value: string | null | undefined): string {
  const v = (value ?? "").trim()
  return FOOTER_GROUPS.some((x) => x.value === v) ? v : ""
}

/**
 * Resolves the navigation label for a page in a given language: an explicit
 * per-language nav label wins, then the page title, then the slug.
 */
export function resolveNavLabel(
  page: {
    slug: string
    titleUa: string
    titleRu: string
    titleEn: string
    navLabelUa?: string | null
    navLabelRu?: string | null
    navLabelEn?: string | null
  },
  lang: Lang,
): string {
  const navLabel = lang === "ua" ? page.navLabelUa : lang === "ru" ? page.navLabelRu : page.navLabelEn
  const title = lang === "ua" ? page.titleUa : lang === "ru" ? page.titleRu : page.titleEn
  return (navLabel?.trim() || title?.trim() || page.titleUa?.trim() || page.slug) as string
}
