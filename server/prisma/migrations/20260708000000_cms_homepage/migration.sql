-- CMS Phase 3: editable homepage content.
-- SAFE / ADDITIVE: creates a brand-new "homepage_sections" table only. No data
-- is removed, no existing column is altered or dropped, and NO other table
-- (products, categories, orders, users, site_pages, site_settings) is touched.
-- Uses IF NOT EXISTS so the migration is idempotent and safe to re-run.

CREATE TABLE IF NOT EXISTS "homepage_sections" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "titleUa" TEXT NOT NULL DEFAULT '',
    "titleRu" TEXT NOT NULL DEFAULT '',
    "titleEn" TEXT NOT NULL DEFAULT '',
    "contentUa" TEXT NOT NULL DEFAULT '',
    "contentRu" TEXT NOT NULL DEFAULT '',
    "contentEn" TEXT NOT NULL DEFAULT '',
    "image" TEXT,
    "buttonTextUa" TEXT NOT NULL DEFAULT '',
    "buttonTextRu" TEXT NOT NULL DEFAULT '',
    "buttonTextEn" TEXT NOT NULL DEFAULT '',
    "buttonUrl" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "homepage_sections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "homepage_sections_key_key" ON "homepage_sections"("key");
CREATE INDEX IF NOT EXISTS "homepage_sections_type_idx" ON "homepage_sections"("type");
CREATE INDEX IF NOT EXISTS "homepage_sections_isActive_idx" ON "homepage_sections"("isActive");
