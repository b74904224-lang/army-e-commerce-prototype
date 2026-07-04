-- Admin CMS expansion: New Arrivals + SEO fields, editable pages & site settings.
-- SAFE / ADDITIVE: only adds nullable columns (or columns with defaults) and new
-- tables. No data is removed and no existing column is dropped or retyped.

-- Product: New Arrivals + SEO -------------------------------------------------
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "isNew" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "newSortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaTitleUa" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaTitleRu" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaTitleEn" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaDescriptionUa" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaDescriptionRu" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "metaDescriptionEn" TEXT;
CREATE INDEX IF NOT EXISTS "products_isNew_idx" ON "products"("isNew");

-- Category: SEO ---------------------------------------------------------------
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaTitleUa" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaTitleRu" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaTitleEn" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaDescriptionUa" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaDescriptionRu" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "metaDescriptionEn" TEXT;

-- Order: internal manager comment ---------------------------------------------
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "adminComment" TEXT;

-- Site pages ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "site_pages" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "titleUa" TEXT NOT NULL DEFAULT '',
  "titleRu" TEXT NOT NULL DEFAULT '',
  "titleEn" TEXT NOT NULL DEFAULT '',
  "contentUa" TEXT NOT NULL DEFAULT '',
  "contentRu" TEXT NOT NULL DEFAULT '',
  "contentEn" TEXT NOT NULL DEFAULT '',
  "metaTitleUa" TEXT,
  "metaTitleRu" TEXT,
  "metaTitleEn" TEXT,
  "metaDescriptionUa" TEXT,
  "metaDescriptionRu" TEXT,
  "metaDescriptionEn" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "site_pages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "site_pages_slug_key" ON "site_pages"("slug");

-- Site settings ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "site_settings" (
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL DEFAULT '',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);
