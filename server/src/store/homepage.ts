// Homepage content repository (CMS Phase 3) with a DATABASE-or-FALLBACK pattern.
//
// The public homepage always renders: when the DB is unreachable or a section
// row is missing, the storefront components fall back to their bundled static
// copy. This module NEVER touches products, prices, orders, media or category
// data — featured categories are stored by slug only, and the new-arrivals
// block only stores presentation settings (title / subtitle / count /
// visibility). The actual isNew products stay managed in /admin/new-arrivals.

import { withDb, tryDb } from "../lib/db.js"

/* ------------------------------- Types ------------------------------- */

export type HomepageSectionType =
  | "HERO"
  | "NEW_ARRIVALS"
  | "BENEFIT"
  | "BLOCK"
  | "FEATURED_CATEGORY"

/** Fixed keys for the singleton sections. */
export const HERO_KEY = "hero"
export const NEW_ARRIVALS_KEY = "new_arrivals"

/** Repeatable section types manageable through the /sections CRUD endpoints. */
export const REPEATABLE_TYPES: HomepageSectionType[] = ["BENEFIT", "BLOCK", "FEATURED_CATEGORY"]

/** A normalized homepage section, close to the DB columns for 1:1 editing. */
export interface HomepageSectionDTO {
  id: string
  type: HomepageSectionType
  key: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  image: string | null
  buttonTextUa: string
  buttonTextRu: string
  buttonTextEn: string
  buttonUrl: string | null
  data: Record<string, unknown>
  isActive: boolean
  sortOrder: number
}

/** Public payload consumed by the storefront homepage. */
export interface PublicHomepage {
  hero: HomepageSectionDTO | null
  newArrivals: HomepageSectionDTO | null
  benefits: HomepageSectionDTO[]
  blocks: HomepageSectionDTO[]
  featuredCategories: HomepageSectionDTO[]
}

/** Admin payload: every section including inactive ones. */
export interface AdminHomepage extends PublicHomepage {}

interface SectionRow {
  id: string
  type: string
  key: string
  titleUa: string
  titleRu: string
  titleEn: string
  contentUa: string
  contentRu: string
  contentEn: string
  image: string | null
  buttonTextUa: string
  buttonTextRu: string
  buttonTextEn: string
  buttonUrl: string | null
  data: unknown
  isActive: boolean
  sortOrder: number
}

function toType(value: string): HomepageSectionType {
  switch (value) {
    case "HERO":
    case "NEW_ARRIVALS":
    case "BENEFIT":
    case "BLOCK":
    case "FEATURED_CATEGORY":
      return value
    default:
      return "BLOCK"
  }
}

function rowToDTO(row: SectionRow): HomepageSectionDTO {
  return {
    id: row.id,
    type: toType(row.type),
    key: row.key,
    titleUa: row.titleUa,
    titleRu: row.titleRu,
    titleEn: row.titleEn,
    contentUa: row.contentUa,
    contentRu: row.contentRu,
    contentEn: row.contentEn,
    image: row.image,
    buttonTextUa: row.buttonTextUa,
    buttonTextRu: row.buttonTextRu,
    buttonTextEn: row.buttonTextEn,
    buttonUrl: row.buttonUrl,
    data:
      row.data && typeof row.data === "object" && !Array.isArray(row.data)
        ? (row.data as Record<string, unknown>)
        : {},
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  }
}

function bySort(a: HomepageSectionDTO, b: HomepageSectionDTO): number {
  return a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
}

function groupSections(rows: SectionRow[]): {
  hero: HomepageSectionDTO | null
  newArrivals: HomepageSectionDTO | null
  benefits: HomepageSectionDTO[]
  blocks: HomepageSectionDTO[]
  featuredCategories: HomepageSectionDTO[]
} {
  const dtos = rows.map(rowToDTO)
  return {
    hero: dtos.find((d) => d.type === "HERO") ?? null,
    newArrivals: dtos.find((d) => d.type === "NEW_ARRIVALS") ?? null,
    benefits: dtos.filter((d) => d.type === "BENEFIT").sort(bySort),
    blocks: dtos.filter((d) => d.type === "BLOCK").sort(bySort),
    featuredCategories: dtos.filter((d) => d.type === "FEATURED_CATEGORY").sort(bySort),
  }
}

/* ------------------------------ Reads -------------------------------- */

/**
 * Public homepage content. Repeatable lists (benefits / blocks / featured
 * categories) include ACTIVE rows only. The singleton hero / new-arrivals rows
 * are returned regardless of their active flag so the storefront can honor an
 * explicit "hide this block" toggle (isActive=false) rather than silently
 * reverting to the default. Returns an all-empty payload when the DB is
 * unavailable, so every component falls back to its bundled static copy.
 */
export async function getPublicHomepage(): Promise<PublicHomepage> {
  const rows = await withDb<SectionRow[] | null>(
    async (db) =>
      (await db.homepageSection.findMany({
        where: {
          OR: [
            { isActive: true },
            { type: "HERO" },
            { type: "NEW_ARRIVALS" },
          ],
        },
      })) as unknown as SectionRow[],
    null,
    "homepage.public",
  )
  const grouped = groupSections(rows ?? [])
  return grouped
}

/** Admin listing: EVERY section (active or not), grouped by kind. */
export async function getAdminHomepage(): Promise<AdminHomepage> {
  const rows = await withDb<SectionRow[] | null>(
    async (db) => (await db.homepageSection.findMany()) as unknown as SectionRow[],
    null,
    "homepage.admin",
  )
  return groupSections(rows ?? [])
}

/* ------------------------------ Writes ------------------------------- */

// Shape accepted when upserting the singleton hero / new-arrivals sections.
export interface SingletonInput {
  titleUa?: string
  titleRu?: string
  titleEn?: string
  contentUa?: string
  contentRu?: string
  contentEn?: string
  image?: string | null
  buttonTextUa?: string
  buttonTextRu?: string
  buttonTextEn?: string
  buttonUrl?: string | null
  data?: Record<string, unknown>
  isActive?: boolean
}

// Shape accepted when creating / updating a repeatable section.
export interface SectionInput extends SingletonInput {
  sortOrder?: number
}

function pickCreate(input: SingletonInput) {
  return {
    titleUa: input.titleUa ?? "",
    titleRu: input.titleRu ?? "",
    titleEn: input.titleEn ?? "",
    contentUa: input.contentUa ?? "",
    contentRu: input.contentRu ?? "",
    contentEn: input.contentEn ?? "",
    image: input.image ?? null,
    buttonTextUa: input.buttonTextUa ?? "",
    buttonTextRu: input.buttonTextRu ?? "",
    buttonTextEn: input.buttonTextEn ?? "",
    buttonUrl: input.buttonUrl ?? null,
    data: (input.data ?? {}) as object,
    isActive: input.isActive ?? true,
  }
}

function pickUpdate(input: SectionInput) {
  const patch: Record<string, unknown> = {}
  const keys: (keyof SectionInput)[] = [
    "titleUa",
    "titleRu",
    "titleEn",
    "contentUa",
    "contentRu",
    "contentEn",
    "image",
    "buttonTextUa",
    "buttonTextRu",
    "buttonTextEn",
    "buttonUrl",
    "data",
    "isActive",
    "sortOrder",
  ]
  for (const k of keys) {
    if (input[k] !== undefined) patch[k] = input[k]
  }
  return patch
}

/**
 * Upserts a singleton section (HERO or NEW_ARRIVALS) by its fixed key.
 * Returns the resulting DTO, or null when the DB write fails.
 */
export async function upsertSingleton(
  type: Extract<HomepageSectionType, "HERO" | "NEW_ARRIVALS">,
  key: string,
  input: SingletonInput,
): Promise<HomepageSectionDTO | null> {
  const result = await tryDb(
    (db) =>
      db.homepageSection.upsert({
        where: { key },
        create: { type, key, sortOrder: 0, ...pickCreate(input) },
        update: pickUpdate(input),
      }),
    "homepage.upsertSingleton",
  )
  return result.ok ? rowToDTO(result.value as unknown as SectionRow) : null
}

/** Creates a repeatable section (BENEFIT / BLOCK / FEATURED_CATEGORY). */
export async function createSection(
  type: HomepageSectionType,
  key: string,
  input: SectionInput,
): Promise<HomepageSectionDTO | null> {
  const result = await tryDb(
    (db) =>
      db.homepageSection.create({
        data: { type, key, sortOrder: input.sortOrder ?? 0, ...pickCreate(input) },
      }),
    "homepage.createSection",
  )
  return result.ok ? rowToDTO(result.value as unknown as SectionRow) : null
}

/** Updates a repeatable section by id. Returns null when the row is missing. */
export async function updateSection(
  id: string,
  input: SectionInput,
): Promise<HomepageSectionDTO | null> {
  const result = await tryDb(
    (db) => db.homepageSection.update({ where: { id }, data: pickUpdate(input) }),
    "homepage.updateSection",
  )
  return result.ok ? rowToDTO(result.value as unknown as SectionRow) : null
}

/**
 * Soft-archives a section (isActive=false) by default so nothing is lost by
 * accident; pass hard=true to permanently remove it. Returns true on success.
 */
export async function deleteSection(id: string, hard: boolean): Promise<boolean> {
  if (hard) {
    const result = await tryDb((db) => db.homepageSection.delete({ where: { id } }), "homepage.hardDelete")
    return result.ok
  }
  const result = await tryDb(
    (db) => db.homepageSection.update({ where: { id }, data: { isActive: false } }),
    "homepage.archive",
  )
  return result.ok
}
