// CMS Phase 5: Media Library store. Thin DB layer over the MediaAsset table.
// All operations degrade gracefully (return empty/false) when the DB is not
// configured, matching the rest of the CMS. Files themselves are written by the
// uploads route; this only records metadata.

import { withDb, tryDb } from "../lib/db.js"

export interface MediaAsset {
  id: string
  url: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  altUa: string
  altRu: string
  altEn: string
  folder: string
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

interface MediaRow {
  id: string
  url: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  width: number | null
  height: number | null
  altUa: string
  altRu: string
  altEn: string
  folder: string
  isArchived: boolean
  createdAt: Date
  updatedAt: Date
}

function rowToAsset(row: MediaRow): MediaAsset {
  return {
    id: row.id,
    url: row.url,
    filename: row.filename,
    originalName: row.originalName,
    mimeType: row.mimeType,
    size: row.size,
    width: row.width,
    height: row.height,
    altUa: row.altUa,
    altRu: row.altRu,
    altEn: row.altEn,
    folder: row.folder,
    isArchived: row.isArchived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export interface ListMediaOptions {
  search?: string
  includeArchived?: boolean
  folder?: string
  limit?: number
}

/** Lists media assets, newest first. Optional case-insensitive name search. */
export async function listMedia(opts: ListMediaOptions = {}): Promise<MediaAsset[]> {
  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500)
  const rows = await withDb<MediaRow[] | null>(
    async (db) =>
      (await db.mediaAsset.findMany({
        where: {
          ...(opts.includeArchived ? {} : { isArchived: false }),
          ...(opts.folder ? { folder: opts.folder } : {}),
          ...(opts.search
            ? {
                OR: [
                  { originalName: { contains: opts.search, mode: "insensitive" } },
                  { filename: { contains: opts.search, mode: "insensitive" } },
                  { folder: { contains: opts.search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      })) as unknown as MediaRow[],
    null,
    "media.list",
  )
  return (rows ?? []).map(rowToAsset)
}

export interface CreateMediaInput {
  url: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  width?: number | null
  height?: number | null
  folder?: string
}

/** Records one uploaded file. Returns the created asset, or null on failure. */
export async function createMedia(input: CreateMediaInput): Promise<MediaAsset | null> {
  const result = await tryDb(
    (db) =>
      db.mediaAsset.create({
        data: {
          url: input.url,
          filename: input.filename,
          originalName: input.originalName.slice(0, 300),
          mimeType: input.mimeType.slice(0, 100),
          size: Math.max(0, Math.floor(input.size)),
          width: input.width ?? null,
          height: input.height ?? null,
          folder: (input.folder ?? "").slice(0, 120),
        },
      }),
    "media.create",
  )
  return result.ok ? rowToAsset(result.value as unknown as MediaRow) : null
}

/** Updates editable metadata (alt text, folder). Returns updated asset or null. */
export async function updateMedia(
  id: string,
  patch: Partial<Pick<MediaAsset, "altUa" | "altRu" | "altEn" | "folder">>,
): Promise<MediaAsset | null> {
  const result = await tryDb(
    (db) =>
      db.mediaAsset.update({
        where: { id },
        data: {
          ...(patch.altUa !== undefined ? { altUa: patch.altUa.slice(0, 300) } : {}),
          ...(patch.altRu !== undefined ? { altRu: patch.altRu.slice(0, 300) } : {}),
          ...(patch.altEn !== undefined ? { altEn: patch.altEn.slice(0, 300) } : {}),
          ...(patch.folder !== undefined ? { folder: patch.folder.slice(0, 120) } : {}),
        },
      }),
    "media.update",
  )
  return result.ok ? rowToAsset(result.value as unknown as MediaRow) : null
}

/** Soft-archives an asset (keeps the file so existing references never break). */
export async function archiveMedia(id: string): Promise<boolean> {
  const result = await tryDb(
    (db) => db.mediaAsset.update({ where: { id }, data: { isArchived: true } }),
    "media.archive",
  )
  return result.ok
}

/** Fetches a single asset by id (used before hard delete to find the file). */
export async function getMedia(id: string): Promise<MediaAsset | null> {
  const rows = await withDb<MediaRow[] | null>(
    async (db) => (await db.mediaAsset.findMany({ where: { id }, take: 1 })) as unknown as MediaRow[],
    null,
    "media.get",
  )
  const row = rows?.[0]
  return row ? rowToAsset(row) : null
}

/** Deletes the DB row for an asset. Returns true on success. */
export async function deleteMediaRow(id: string): Promise<boolean> {
  const result = await tryDb((db) => db.mediaAsset.delete({ where: { id } }), "media.delete")
  return result.ok
}

/** Cheap count of non-archived media (for the dashboard). */
export async function countMedia(): Promise<number> {
  return withDb<number>(
    (db) => db.mediaAsset.count({ where: { isArchived: false } }),
    0,
    "media.count",
  )
}
