-- CMS Phase 4: page block builder + draft/publish lifecycle.
-- SAFE / ADDITIVE: adds three OPTIONAL columns to the existing "site_pages"
-- table only. No row is deleted, no existing column is altered or dropped, and
-- NO other table (products, categories, orders, users, site_settings,
-- homepage_sections) is touched. Uses IF NOT EXISTS so it is idempotent and
-- safe to re-run.
--
--   "blocks"      JSONB (nullable)  -> ordered array of typed content blocks.
--                                      NULL/empty => fall back to contentUa/Ru/En.
--   "status"      TEXT default 'PUBLISHED' -> DRAFT | PUBLISHED | ARCHIVED.
--                                      Existing rows become PUBLISHED, so nothing
--                                      is hidden by this migration.
--   "publishedAt" TIMESTAMP (nullable) -> first-published timestamp bookkeeping.

ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "blocks" JSONB;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "site_pages_status_idx" ON "site_pages"("status");
