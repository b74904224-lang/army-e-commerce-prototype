-- CMS Phase 2: finer-grained navigation placement for manager-created pages.
-- SAFE / ADDITIVE: only adds columns with safe defaults (or nullable columns)
-- to the existing "site_pages" table. No data is removed, no column is dropped
-- or retyped, and no other table (products, categories, orders, users) is
-- touched. Existing pages keep their current visibility unchanged.

ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "showInMobileMenu" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "showInQuickLinks" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "headerGroup" TEXT;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "footerGroup" TEXT;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "navLabelUa" TEXT;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "navLabelRu" TEXT;
ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "navLabelEn" TEXT;
