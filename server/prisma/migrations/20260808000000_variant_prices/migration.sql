-- Variant prices: per-option / per-combination product pricing.
-- FULLY ADDITIVE + NON-DESTRUCTIVE: adds ONE nullable-safe JSONB column with a
-- '{}' default to the existing products table. No rows are modified, no data
-- is rewritten, nothing is dropped. Safe to run on production.
--
-- Shape (stable ids only, never localized labels):
--   { "combination": { "color=black|thickness=15mm": 600 },
--     "option":      { "thickness=15mm": 526.44 } }
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "variantPrices" JSONB NOT NULL DEFAULT '{}';
