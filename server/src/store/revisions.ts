// CMS Phase 5: version history for CMS pages ONLY (never products).
// Before each page save we snapshot the current DB row into SitePageRevision so
// an admin can view and restore previous versions. All operations are
// best-effort and never block the page save itself.

import type { PrismaClient } from "@prisma/client"
import { withDb, tryDb } from "../lib/db.js"

// Keep at most this many revisions per page (old ones are pruned) to bound
// storage growth. Restores create a new revision too, so history is preserved.
const MAX_REVISIONS_PER_PAGE = 30

export interface SitePageRevision {
  id: string
  pageId: string
  slug: string
  snapshot: unknown
  createdById: string | null
  createdAt: string
}

interface RevisionRow {
  id: string
  pageId: string
  slug: string
  snapshot: unknown
  createdById: string | null
  createdAt: Date
}

function rowToRevision(row: RevisionRow): SitePageRevision {
  return {
    id: row.id,
    pageId: row.pageId,
    slug: row.slug,
    snapshot: row.snapshot,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
  }
}

/**
 * Records a snapshot of a page. `snapshot` should be the full existing row
 * (plain JSON). Best-effort: failures are swallowed so a page save never fails
 * because history could not be written. Prunes old revisions afterwards.
 */
export async function recordRevision(
  db: PrismaClient,
  input: { pageId: string; slug: string; snapshot: unknown; createdById?: string | null },
): Promise<void> {
  try {
    await db.sitePageRevision.create({
      data: {
        pageId: input.pageId,
        slug: input.slug,
        snapshot: input.snapshot as object,
        createdById: input.createdById ?? null,
      },
    })
    // Prune anything beyond the newest MAX_REVISIONS_PER_PAGE for this page.
    const old = await db.sitePageRevision.findMany({
      where: { pageId: input.pageId },
      orderBy: { createdAt: "desc" },
      skip: MAX_REVISIONS_PER_PAGE,
      select: { id: true },
    })
    if (old.length > 0) {
      await db.sitePageRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } })
    }
  } catch (err) {
    console.error("[revisions] recordRevision failed (non-fatal):", err instanceof Error ? err.message : err)
  }
}

/** Lists revisions for a page slug, newest first (snapshot omitted for size). */
export async function listRevisions(slug: string): Promise<Omit<SitePageRevision, "snapshot">[]> {
  const rows = await withDb<RevisionRow[] | null>(
    async (db) =>
      (await db.sitePageRevision.findMany({
        where: { slug },
        orderBy: { createdAt: "desc" },
        take: MAX_REVISIONS_PER_PAGE,
      })) as unknown as RevisionRow[],
    null,
    "revisions.list",
  )
  return (rows ?? []).map((r) => {
    const { snapshot: _snapshot, ...rest } = rowToRevision(r)
    return rest
  })
}

/** Fetches one revision (with its full snapshot) for viewing / restoring. */
export async function getRevision(id: string): Promise<SitePageRevision | null> {
  const rows = await withDb<RevisionRow[] | null>(
    async (db) => (await db.sitePageRevision.findMany({ where: { id }, take: 1 })) as unknown as RevisionRow[],
    null,
    "revisions.get",
  )
  const row = rows?.[0]
  return row ? rowToRevision(row) : null
}
