-- CMS Phase 1: manager-created pages + header/footer navigation controls.
-- SAFE / ADDITIVE: only adds columns with safe defaults (or nullable columns)
-- to the existing "site_pages" table. No data is removed, no column is dropped
-- or retyped, and no other table (products, categories, orders, users) is
-- touched.

ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "showInHeader" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "showInFooter" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "coverImage" TEXT;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "pageType" TEXT NOT NULL DEFAULT 'DEFAULT';

CREATE INDEX IF NOT EXISTS "site_pages_isActive_idx" ON "site_pages"("isActive");
