-- CMS Phase 5: Media Library, Menu Builder, Page Revisions, extended Roles.
-- FULLY ADDITIVE + NON-DESTRUCTIVE: only adds new enum values, new tables and
-- indexes. No existing table is dropped or altered destructively, no data is
-- changed. Safe to run on production.

-- 1) Extend the Role enum (Postgres requires ADD VALUE, idempotent guarded).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                 WHERE t.typname = 'Role' AND e.enumlabel = 'MANAGER') THEN
    ALTER TYPE "Role" ADD VALUE 'MANAGER';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                 WHERE t.typname = 'Role' AND e.enumlabel = 'CONTENT_EDITOR') THEN
    ALTER TYPE "Role" ADD VALUE 'CONTENT_EDITOR';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                 WHERE t.typname = 'Role' AND e.enumlabel = 'ORDERS_MANAGER') THEN
    ALTER TYPE "Role" ADD VALUE 'ORDERS_MANAGER';
  END IF;
END$$;

-- 2) Media Library.
CREATE TABLE IF NOT EXISTS "media_assets" (
  "id" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "originalName" TEXT NOT NULL DEFAULT '',
  "mimeType" TEXT NOT NULL DEFAULT '',
  "size" INTEGER NOT NULL DEFAULT 0,
  "width" INTEGER,
  "height" INTEGER,
  "altUa" TEXT NOT NULL DEFAULT '',
  "altRu" TEXT NOT NULL DEFAULT '',
  "altEn" TEXT NOT NULL DEFAULT '',
  "folder" TEXT NOT NULL DEFAULT '',
  "isArchived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "media_assets_isArchived_idx" ON "media_assets"("isArchived");
CREATE INDEX IF NOT EXISTS "media_assets_createdAt_idx" ON "media_assets"("createdAt");

-- 3) Navigation / Menu Builder.
CREATE TABLE IF NOT EXISTS "navigation_items" (
  "id" TEXT NOT NULL,
  "labelUa" TEXT NOT NULL DEFAULT '',
  "labelRu" TEXT NOT NULL DEFAULT '',
  "labelEn" TEXT NOT NULL DEFAULT '',
  "url" TEXT NOT NULL DEFAULT '/',
  "placement" TEXT NOT NULL DEFAULT 'HEADER',
  "parentId" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "openInNewTab" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "navigation_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "navigation_items_placement_idx" ON "navigation_items"("placement");
CREATE INDEX IF NOT EXISTS "navigation_items_isActive_idx" ON "navigation_items"("isActive");

-- 4) Site page revisions (CMS pages only).
CREATE TABLE IF NOT EXISTS "site_page_revisions" (
  "id" TEXT NOT NULL,
  "pageId" TEXT NOT NULL,
  "slug" TEXT NOT NULL DEFAULT '',
  "snapshot" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "site_page_revisions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "site_page_revisions_pageId_idx" ON "site_page_revisions"("pageId");
CREATE INDEX IF NOT EXISTS "site_page_revisions_slug_idx" ON "site_page_revisions"("slug");
CREATE INDEX IF NOT EXISTS "site_page_revisions_createdAt_idx" ON "site_page_revisions"("createdAt");

-- 5) Extra index for admin log time ordering.
CREATE INDEX IF NOT EXISTS "admin_logs_createdAt_idx" ON "admin_logs"("createdAt");
