// /api/admin — admin login + protected CRUD skeleton.
//
// SECURITY: every route below `/login` requires a valid ADMIN token via the
// requireAdmin guard, which also denies access entirely when no database is
// configured. There is no open/unauthenticated admin surface.

import { Router } from "express"
import { randomUUID } from "node:crypto"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { Prisma } from "@prisma/client"
import { validateBody } from "../middleware/validate.js"
import { requireAdmin } from "../middleware/requireAdmin.js"
import {
  verifyAdminCredentials,
  signAdminToken,
  isAdminAuthConfigured,
} from "../lib/adminAuth.js"
import { getPrisma, tryDb } from "../lib/db.js"
import { env } from "../config/env.js"

export const adminRouter = Router()

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts, please try again later." },
})

/* ------------------------------- Auth -------------------------------- */

const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(1, "Password is required").max(128),
})

// POST /api/admin/login — issue an admin token. 503 when admin auth is not
// configured (no database), 401 on invalid credentials.
adminRouter.post("/login", adminLoginLimiter, validateBody(adminLoginSchema), async (req, res) => {
  if (!isAdminAuthConfigured()) {
    return res.status(503).json({ success: false, message: "Admin access is not configured yet." })
  }
  const { email, password } = req.body
  const admin = await verifyAdminCredentials(email, password)
  if (!admin) {
    return res.status(401).json({ success: false, message: "Invalid credentials" })
  }
  const token = signAdminToken(admin)
  res.json({ token, admin: { email: admin.email, name: admin.name, role: admin.role } })
})

// GET /api/admin/me — confirm the current admin session (used by the frontend gate).
adminRouter.get("/me", requireAdmin, (req, res) => {
  res.json({ admin: { email: req.admin!.email, name: req.admin!.name, role: req.admin!.role } })
})

/* ----------------------------- Helpers ------------------------------- */

/** Records an admin action (best-effort; never blocks the response). */
async function logAction(
  adminUserId: string | undefined,
  action: string,
  entityType: string,
  entityId?: string,
  details: Prisma.InputJsonValue = {},
) {
  await tryDb(
    (db) =>
      db.adminLog.create({
        data: { adminUserId: adminUserId ?? null, action, entityType, entityId: entityId ?? null, details },
      }),
    "admin.log",
  )
}

/** 503 helper for when the DB is configured but unreachable at request time. */
function dbUnavailable(res: import("express").Response) {
  return res.status(503).json({ success: false, message: "Database is temporarily unavailable." })
}

/* ----------------------------- Products ------------------------------ */

const priceModeEnum = z.enum(["REQUEST", "FIXED"])

const productCreateSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  titleUa: z.string().trim().min(1).max(300),
  titleRu: z.string().trim().min(1).max(300),
  titleEn: z.string().trim().min(1).max(300),
  descriptionUa: z.string().max(5000).optional(),
  descriptionRu: z.string().max(5000).optional(),
  descriptionEn: z.string().max(5000).optional(),
  category: z.string().trim().min(1).max(120),
  subcategory: z.string().trim().max(120).nullish(),
  price: z.number().nonnegative().nullish(),
  priceMode: priceModeEnum.optional(),
  currency: z.string().trim().max(8).optional(),
  mainImage: z.string().trim().max(500).nullish(),
  images: z.array(z.string()).max(30).optional(),
  variantOptions: z.array(z.any()).max(30).optional(),
  variantImages: z.record(z.any()).optional(),
  specs: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  isNew: z.boolean().optional(),
  newSortOrder: z.number().int().optional(),
  metaTitleUa: z.string().trim().max(300).nullish(),
  metaTitleRu: z.string().trim().max(300).nullish(),
  metaTitleEn: z.string().trim().max(300).nullish(),
  metaDescriptionUa: z.string().max(1000).nullish(),
  metaDescriptionRu: z.string().max(1000).nullish(),
  metaDescriptionEn: z.string().max(1000).nullish(),
})

const productUpdateSchema = productCreateSchema.partial()

// GET /api/admin/products — full list (incl. inactive), newest sort first.
adminRouter.get("/products", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) => d.product.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    "admin.products.list",
  )
  if (!result.ok) return dbUnavailable(res)
  res.json({ products: result.value })
})

// GET /api/admin/products/:id — single product (all fields) for the editor.
adminRouter.get("/products/:id", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb((d) => d.product.findUnique({ where: { id: req.params.id } }), "admin.products.get")
  if (!result.ok) return dbUnavailable(res)
  if (!result.value) return res.status(404).json({ success: false, message: "Product not found." })
  res.json({ product: result.value })
})

// POST /api/admin/products — create.
adminRouter.post("/products", requireAdmin, validateBody(productCreateSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = req.body as z.infer<typeof productCreateSchema>

  // Enforce slug uniqueness with a friendly 409 (instead of a raw Prisma error).
  const existing = await tryDb((d) => d.product.findUnique({ where: { slug: body.slug } }), "admin.products.slugCheck")
  if (!existing.ok) return dbUnavailable(res)
  if (existing.value) {
    return res.status(409).json({ success: false, message: `Слаг "${body.slug}" вже використовується.` })
  }

  const result = await tryDb(
    (d) =>
      d.product.create({
        data: {
          slug: body.slug,
          titleUa: body.titleUa,
          titleRu: body.titleRu,
          titleEn: body.titleEn,
          descriptionUa: body.descriptionUa ?? "",
          descriptionRu: body.descriptionRu ?? "",
          descriptionEn: body.descriptionEn ?? "",
          category: body.category,
          subcategory: body.subcategory ?? null,
          price: body.price ?? null,
          priceMode: body.priceMode ?? (body.price && body.price > 0 ? "FIXED" : "REQUEST"),
          currency: body.currency ?? "UAH",
          mainImage: body.mainImage ?? null,
          images: (body.images ?? []) as Prisma.InputJsonValue,
          variantOptions: (body.variantOptions ?? []) as Prisma.InputJsonValue,
          variantImages: (body.variantImages ?? {}) as Prisma.InputJsonValue,
          specs: (body.specs ?? {}) as Prisma.InputJsonValue,
          isActive: body.isActive ?? true,
          sortOrder: body.sortOrder ?? 0,
          isNew: body.isNew ?? false,
          newSortOrder: body.newSortOrder ?? 0,
          metaTitleUa: body.metaTitleUa ?? null,
          metaTitleRu: body.metaTitleRu ?? null,
          metaTitleEn: body.metaTitleEn ?? null,
          metaDescriptionUa: body.metaDescriptionUa ?? null,
          metaDescriptionRu: body.metaDescriptionRu ?? null,
          metaDescriptionEn: body.metaDescriptionEn ?? null,
        },
      }),
    "admin.products.create",
  )
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "create", "product", result.value.id, { slug: body.slug })
  res.status(201).json({ product: result.value })
})

// PATCH /api/admin/products/:id — partial update.
adminRouter.patch("/products/:id", requireAdmin, validateBody(productUpdateSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = req.body as z.infer<typeof productUpdateSchema>

  // If the slug is changing, make sure no OTHER product already owns it.
  if (body.slug !== undefined) {
    const existing = await tryDb(
      (d) => d.product.findUnique({ where: { slug: body.slug! } }),
      "admin.products.slugCheck",
    )
    if (!existing.ok) return dbUnavailable(res)
    if (existing.value && existing.value.id !== req.params.id) {
      return res.status(409).json({ success: false, message: `Слаг "${body.slug}" вже використовується.` })
    }
  }

  const data: Prisma.ProductUpdateInput = {}
  if (body.slug !== undefined) data.slug = body.slug
  if (body.titleUa !== undefined) data.titleUa = body.titleUa
  if (body.titleRu !== undefined) data.titleRu = body.titleRu
  if (body.titleEn !== undefined) data.titleEn = body.titleEn
  if (body.descriptionUa !== undefined) data.descriptionUa = body.descriptionUa
  if (body.descriptionRu !== undefined) data.descriptionRu = body.descriptionRu
  if (body.descriptionEn !== undefined) data.descriptionEn = body.descriptionEn
  if (body.category !== undefined) data.category = body.category
  if (body.subcategory !== undefined) data.subcategory = body.subcategory ?? null
  if (body.price !== undefined) data.price = body.price ?? null
  if (body.priceMode !== undefined) data.priceMode = body.priceMode
  if (body.currency !== undefined) data.currency = body.currency
  if (body.mainImage !== undefined) data.mainImage = body.mainImage ?? null
  if (body.images !== undefined) data.images = body.images as Prisma.InputJsonValue
  if (body.variantOptions !== undefined) data.variantOptions = body.variantOptions as Prisma.InputJsonValue
  if (body.variantImages !== undefined) data.variantImages = body.variantImages as Prisma.InputJsonValue
  if (body.specs !== undefined) data.specs = body.specs as Prisma.InputJsonValue
  if (body.isActive !== undefined) data.isActive = body.isActive
  if (body.sortOrder !== undefined) data.sortOrder = body.sortOrder
  if (body.isNew !== undefined) data.isNew = body.isNew
  if (body.newSortOrder !== undefined) data.newSortOrder = body.newSortOrder
  if (body.metaTitleUa !== undefined) data.metaTitleUa = body.metaTitleUa ?? null
  if (body.metaTitleRu !== undefined) data.metaTitleRu = body.metaTitleRu ?? null
  if (body.metaTitleEn !== undefined) data.metaTitleEn = body.metaTitleEn ?? null
  if (body.metaDescriptionUa !== undefined) data.metaDescriptionUa = body.metaDescriptionUa ?? null
  if (body.metaDescriptionRu !== undefined) data.metaDescriptionRu = body.metaDescriptionRu ?? null
  if (body.metaDescriptionEn !== undefined) data.metaDescriptionEn = body.metaDescriptionEn ?? null

  const result = await tryDb((d) => d.product.update({ where: { id: req.params.id }, data }), "admin.products.update")
  if (!result.ok) return res.status(404).json({ success: false, message: "Product not found or database unavailable." })
  await logAction(req.admin!.sub, "update", "product", req.params.id)
  res.json({ product: result.value })
})

// DELETE /api/admin/products/:id — SOFT delete by default (isActive=false), so
// a product is never physically removed by accident and can be restored via
// "Показати". Pass ?hard=true to permanently remove the row.
adminRouter.delete("/products/:id", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const hard = req.query.hard === "true"

  if (hard) {
    const result = await tryDb((d) => d.product.delete({ where: { id: req.params.id } }), "admin.products.hardDelete")
    if (!result.ok) {
      return res.status(404).json({ success: false, message: "Product not found or database unavailable." })
    }
    await logAction(req.admin!.sub, "hardDelete", "product", req.params.id)
    return res.json({ success: true, mode: "hard" })
  }

  const result = await tryDb(
    (d) => d.product.update({ where: { id: req.params.id }, data: { isActive: false } }),
    "admin.products.softDelete",
  )
  if (!result.ok) return res.status(404).json({ success: false, message: "Product not found or database unavailable." })
  await logAction(req.admin!.sub, "softDelete", "product", req.params.id)
  res.json({ success: true, mode: "soft", product: result.value })
})

/* --------------------------- New arrivals ---------------------------- */

// GET /api/admin/new-arrivals — products currently flagged as new, in display order.
adminRouter.get("/new-arrivals", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) =>
      d.product.findMany({
        where: { isNew: true },
        orderBy: [{ newSortOrder: "asc" }, { createdAt: "asc" }],
      }),
    "admin.newArrivals.list",
  )
  if (!result.ok) return dbUnavailable(res)
  res.json({ products: result.value })
})

// POST /api/admin/new-arrivals/:productId — add a product to new arrivals.
// Places it at the end of the list (max newSortOrder + 1).
adminRouter.post("/new-arrivals/:productId", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(async (d) => {
    const last = await d.product.findFirst({
      where: { isNew: true },
      orderBy: { newSortOrder: "desc" },
      select: { newSortOrder: true },
    })
    const nextOrder = (last?.newSortOrder ?? -1) + 1
    return d.product.update({
      where: { id: req.params.productId },
      data: { isNew: true, newSortOrder: nextOrder },
    })
  }, "admin.newArrivals.add")
  if (!result.ok) return res.status(404).json({ success: false, message: "Product not found or database unavailable." })
  await logAction(req.admin!.sub, "addNewArrival", "product", req.params.productId)
  res.json({ product: result.value })
})

// DELETE /api/admin/new-arrivals/:productId — remove a product from new arrivals.
adminRouter.delete("/new-arrivals/:productId", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) => d.product.update({ where: { id: req.params.productId }, data: { isNew: false } }),
    "admin.newArrivals.remove",
  )
  if (!result.ok) return res.status(404).json({ success: false, message: "Product not found or database unavailable." })
  await logAction(req.admin!.sub, "removeNewArrival", "product", req.params.productId)
  res.json({ success: true, product: result.value })
})

// PATCH /api/admin/new-arrivals/reorder — persist a new display order.
// Body: { order: string[] } — product ids in their desired order.
const reorderSchema = z.object({ order: z.array(z.string()).max(500) })

adminRouter.patch("/new-arrivals/reorder", requireAdmin, validateBody(reorderSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { order } = req.body as z.infer<typeof reorderSchema>
  const result = await tryDb(
    (d) =>
      d.$transaction(
        order.map((id, index) =>
          d.product.update({ where: { id }, data: { newSortOrder: index } }),
        ),
      ),
    "admin.newArrivals.reorder",
  )
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "reorderNewArrivals", "product", undefined, { count: order.length })
  res.json({ success: true, count: order.length })
})

// POST /api/admin/products/bulk-new-arrivals — add/remove many products at once.
// Body: { ids: string[], isNew: boolean }.
const bulkNewArrivalsSchema = z.object({
  ids: z.array(z.string()).min(1).max(500),
  isNew: z.boolean(),
})

adminRouter.post("/products/bulk-new-arrivals", requireAdmin, validateBody(bulkNewArrivalsSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { ids, isNew } = req.body as z.infer<typeof bulkNewArrivalsSchema>
  const result = await tryDb(async (d) => {
    if (isNew) {
      const last = await d.product.findFirst({
        where: { isNew: true },
        orderBy: { newSortOrder: "desc" },
        select: { newSortOrder: true },
      })
      let nextOrder = (last?.newSortOrder ?? -1) + 1
      // Assign sequential order to newly added products (preserving existing ones).
      await d.$transaction(
        ids.map((id) =>
          d.product.update({ where: { id }, data: { isNew: true, newSortOrder: nextOrder++ } }),
        ),
      )
      return { count: ids.length }
    }
    const updated = await d.product.updateMany({ where: { id: { in: ids } }, data: { isNew: false } })
    return { count: updated.count }
  }, "admin.products.bulkNewArrivals")
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "bulkNewArrivals", "product", undefined, { count: result.value.count, isNew })
  res.json({ success: true, count: result.value.count })
})

// POST /api/admin/products/bulk-move-category — move selected products to a
// category. Body: { ids: string[], to: slug }.
const bulkMoveSelectedSchema = z.object({
  ids: z.array(z.string()).min(1).max(500),
  to: z.string().trim().min(1).max(120),
})

adminRouter.post("/products/bulk-move-category", requireAdmin, validateBody(bulkMoveSelectedSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { ids, to } = req.body as z.infer<typeof bulkMoveSelectedSchema>
  const result = await tryDb(
    (d) => d.product.updateMany({ where: { id: { in: ids } }, data: { category: to } }),
    "admin.products.bulkMoveCategory",
  )
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "bulkMoveCategory", "product", undefined, { to, moved: result.value.count })
  res.json({ success: true, moved: result.value.count })
})

/* ---------------------------- Categories ----------------------------- */

const slugField = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may contain lowercase letters, numbers and single hyphens only.")

const categoryCreateSchema = z.object({
  slug: slugField,
  titleUa: z.string().trim().min(1).max(300),
  titleRu: z.string().trim().min(1).max(300),
  titleEn: z.string().trim().min(1).max(300),
  descriptionUa: z.string().max(5000).optional(),
  descriptionRu: z.string().max(5000).optional(),
  descriptionEn: z.string().max(5000).optional(),
  image: z.string().trim().max(500).nullish(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  metaTitleUa: z.string().trim().max(300).nullish(),
  metaTitleRu: z.string().trim().max(300).nullish(),
  metaTitleEn: z.string().trim().max(300).nullish(),
  metaDescriptionUa: z.string().max(1000).nullish(),
  metaDescriptionRu: z.string().max(1000).nullish(),
  metaDescriptionEn: z.string().max(1000).nullish(),
})

const categoryUpdateSchema = categoryCreateSchema.partial()

// GET /api/admin/categories — full list (incl. hidden) with product counts.
adminRouter.get("/categories", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(async (d) => {
    const categories = await d.category.findMany({ orderBy: [{ sortOrder: "asc" }, { titleUa: "asc" }] })
    // Product counts per category slug (counts every product, active or not).
    const grouped = await d.product.groupBy({ by: ["category"], _count: { _all: true } })
    const counts = new Map<string, number>()
    for (const g of grouped) counts.set(g.category, g._count._all)
    return categories.map((c) => ({ ...c, productCount: counts.get(c.slug) ?? 0 }))
  }, "admin.categories.list")
  if (!result.ok) return dbUnavailable(res)
  res.json({ categories: result.value })
})

// POST /api/admin/categories — create.
adminRouter.post("/categories", requireAdmin, validateBody(categoryCreateSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = req.body as z.infer<typeof categoryCreateSchema>

  const existing = await tryDb((d) => d.category.findUnique({ where: { slug: body.slug } }), "admin.categories.slugCheck")
  if (!existing.ok) return dbUnavailable(res)
  if (existing.value) {
    return res.status(409).json({ success: false, message: `Слаг "${body.slug}" вже використовується.` })
  }

  const result = await tryDb(
    (d) =>
      d.category.create({
        data: {
          slug: body.slug,
          titleUa: body.titleUa,
          titleRu: body.titleRu,
          titleEn: body.titleEn,
          descriptionUa: body.descriptionUa ?? "",
          descriptionRu: body.descriptionRu ?? "",
          descriptionEn: body.descriptionEn ?? "",
          image: body.image ?? null,
          isActive: body.isActive ?? true,
          sortOrder: body.sortOrder ?? 0,
          metaTitleUa: body.metaTitleUa ?? null,
          metaTitleRu: body.metaTitleRu ?? null,
          metaTitleEn: body.metaTitleEn ?? null,
          metaDescriptionUa: body.metaDescriptionUa ?? null,
          metaDescriptionRu: body.metaDescriptionRu ?? null,
          metaDescriptionEn: body.metaDescriptionEn ?? null,
        },
      }),
    "admin.categories.create",
  )
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "create", "category", result.value.id, { slug: body.slug })
  res.status(201).json({ category: result.value })
})

// PATCH /api/admin/categories/:id — partial update (rename, hide/show, reorder).
// When the slug changes, all products referencing the old slug are migrated in
// the same transaction so the catalog never loses items.
adminRouter.patch("/categories/:id", requireAdmin, validateBody(categoryUpdateSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = req.body as z.infer<typeof categoryUpdateSchema>

  const currentRes = await tryDb((d) => d.category.findUnique({ where: { id: req.params.id } }), "admin.categories.get")
  if (!currentRes.ok) return dbUnavailable(res)
  if (!currentRes.value) return res.status(404).json({ success: false, message: "Category not found." })
  const current = currentRes.value

  if (body.slug !== undefined && body.slug !== current.slug) {
    const dup = await tryDb((d) => d.category.findUnique({ where: { slug: body.slug! } }), "admin.categories.slugCheck")
    if (!dup.ok) return dbUnavailable(res)
    if (dup.value) {
      return res.status(409).json({ success: false, message: `Слаг "${body.slug}" вже використовується.` })
    }
  }

  const data: Prisma.CategoryUpdateInput = {}
  if (body.slug !== undefined) data.slug = body.slug
  if (body.titleUa !== undefined) data.titleUa = body.titleUa
  if (body.titleRu !== undefined) data.titleRu = body.titleRu
  if (body.titleEn !== undefined) data.titleEn = body.titleEn
  if (body.descriptionUa !== undefined) data.descriptionUa = body.descriptionUa
  if (body.descriptionRu !== undefined) data.descriptionRu = body.descriptionRu
  if (body.descriptionEn !== undefined) data.descriptionEn = body.descriptionEn
  if (body.image !== undefined) data.image = body.image ?? null
  if (body.isActive !== undefined) data.isActive = body.isActive
  if (body.sortOrder !== undefined) data.sortOrder = body.sortOrder
  if (body.metaTitleUa !== undefined) data.metaTitleUa = body.metaTitleUa ?? null
  if (body.metaTitleRu !== undefined) data.metaTitleRu = body.metaTitleRu ?? null
  if (body.metaTitleEn !== undefined) data.metaTitleEn = body.metaTitleEn ?? null
  if (body.metaDescriptionUa !== undefined) data.metaDescriptionUa = body.metaDescriptionUa ?? null
  if (body.metaDescriptionRu !== undefined) data.metaDescriptionRu = body.metaDescriptionRu ?? null
  if (body.metaDescriptionEn !== undefined) data.metaDescriptionEn = body.metaDescriptionEn ?? null

  const slugChanged = body.slug !== undefined && body.slug !== current.slug
  const result = await tryDb(async (d) => {
    if (slugChanged) {
      return d.$transaction(async (tx) => {
        const updated = await tx.category.update({ where: { id: req.params.id }, data })
        await tx.product.updateMany({ where: { category: current.slug }, data: { category: body.slug! } })
        return updated
      })
    }
    return d.category.update({ where: { id: req.params.id }, data })
  }, "admin.categories.update")
  if (!result.ok) return res.status(404).json({ success: false, message: "Category not found or database unavailable." })
  await logAction(req.admin!.sub, "update", "category", req.params.id, slugChanged ? { from: current.slug, to: body.slug } : {})
  res.json({ category: result.value })
})

// DELETE /api/admin/categories/:id — permanent delete. Blocked with a 409 when
// products still reference the category, unless ?reassignTo=<slug> is provided
// (products are migrated to that slug first). To simply hide a category from the
// storefront without deleting, PATCH { isActive: false } instead.
adminRouter.delete("/categories/:id", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const reassignTo = typeof req.query.reassignTo === "string" ? req.query.reassignTo.trim() : ""

  const currentRes = await tryDb((d) => d.category.findUnique({ where: { id: req.params.id } }), "admin.categories.get")
  if (!currentRes.ok) return dbUnavailable(res)
  if (!currentRes.value) return res.status(404).json({ success: false, message: "Category not found." })
  const current = currentRes.value

  const countRes = await tryDb((d) => d.product.count({ where: { category: current.slug } }), "admin.categories.count")
  if (!countRes.ok) return dbUnavailable(res)
  const productCount = countRes.value

  if (productCount > 0 && !reassignTo) {
    return res.status(409).json({
      success: false,
      message: `Cannot delete: ${productCount} product(s) still use this category. Reassign them first.`,
      productCount,
    })
  }

  const result = await tryDb(async (d) => {
    return d.$transaction(async (tx) => {
      if (productCount > 0) {
        await tx.product.updateMany({ where: { category: current.slug }, data: { category: reassignTo } })
      }
      await tx.category.delete({ where: { id: req.params.id } })
    })
  }, "admin.categories.delete")
  if (!result.ok) return res.status(404).json({ success: false, message: "Category not found or database unavailable." })
  await logAction(req.admin!.sub, "delete", "category", req.params.id, { slug: current.slug, reassignTo: reassignTo || null, productCount })
  res.json({ success: true, reassignedTo: reassignTo || null, productCount })
})

// POST /api/admin/categories/bulk-move — move every product from one category
// slug to another in a single update. Body: { from: slug, to: slug }.
const bulkMoveSchema = z.object({
  from: z.string().trim().min(1).max(120),
  to: z.string().trim().min(1).max(120),
})

adminRouter.post("/categories/bulk-move", requireAdmin, validateBody(bulkMoveSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { from, to } = req.body as z.infer<typeof bulkMoveSchema>
  const result = await tryDb(
    (d) => d.product.updateMany({ where: { category: from }, data: { category: to } }),
    "admin.categories.bulkMove",
  )
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "bulkMove", "category", undefined, { from, to, moved: result.value.count })
  res.json({ success: true, moved: result.value.count })
})

/* ------------------------------ Orders ------------------------------- */

// GET /api/admin/orders — list orders with items (newest first).
adminRouter.get("/orders", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) => d.order.findMany({ include: { items: true }, orderBy: { createdAt: "desc" }, take: 200 }),
    "admin.orders.list",
  )
  if (!result.ok) return dbUnavailable(res)
  res.json({ orders: result.value })
})

const statusSchema = z.object({
  status: z.enum(["NEW", "PROCESSING", "COMPLETED", "CANCELLED"]).optional(),
  // Internal manager note. Pass null/"" to clear it.
  adminComment: z.string().max(2000).nullish(),
})

// PATCH /api/admin/orders/:id/status — change order status and/or manager note.
adminRouter.patch("/orders/:id/status", requireAdmin, validateBody(statusSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { status, adminComment } = req.body as z.infer<typeof statusSchema>
  const data: Prisma.OrderUpdateInput = {}
  if (status !== undefined) data.status = status
  if (adminComment !== undefined) data.adminComment = adminComment ? adminComment : null
  const result = await tryDb(
    (d) => d.order.update({ where: { id: req.params.id }, data }),
    "admin.orders.status",
  )
  if (!result.ok) return res.status(404).json({ success: false, message: "Order not found or database unavailable." })
  await logAction(req.admin!.sub, "status", "order", req.params.id, { status: status ?? null })
  res.json({ order: result.value })
})

/* ------------------------------- Users ------------------------------- */

// GET /api/admin/users — list users (never returns password hashes) with order counts.
adminRouter.get("/users", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) =>
      d.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          createdAt: true,
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    "admin.users.list",
  )
  if (!result.ok) return dbUnavailable(res)
  const users = result.value.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role,
    createdAt: u.createdAt,
    orderCount: u._count.orders,
  }))
  res.json({ users })
})

// PATCH /api/admin/users/:id/role — change a user's role. Guards against
// demoting the last remaining ADMIN so the panel can never be locked out.
const roleSchema = z.object({ role: z.enum(["USER", "ADMIN"]) })

adminRouter.patch("/users/:id/role", requireAdmin, validateBody(roleSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { role } = req.body as z.infer<typeof roleSchema>

  const result = await tryDb(async (d) => {
    const target = await d.user.findUnique({ where: { id: req.params.id }, select: { id: true, role: true } })
    if (!target) return { error: "notfound" as const }
    // Prevent removing the last ADMIN.
    if (target.role === "ADMIN" && role === "USER") {
      const adminCount = await d.user.count({ where: { role: "ADMIN" } })
      if (adminCount <= 1) return { error: "lastadmin" as const }
    }
    const updated = await d.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, email: true, name: true, phone: true, role: true, createdAt: true },
    })
    return { user: updated }
  }, "admin.users.role")

  if (!result.ok) return dbUnavailable(res)
  if ("error" in result.value) {
    if (result.value.error === "notfound") {
      return res.status(404).json({ success: false, message: "User not found." })
    }
    return res.status(409).json({ success: false, message: "Неможливо зняти роль з останнього адміністратора." })
  }
  await logAction(req.admin!.sub, "role", "user", req.params.id, { role })
  res.json({ user: result.value.user })
})

/* ------------------------------- Pages ------------------------------- */

const pageUpsertSchema = z.object({
  titleUa: z.string().max(300).optional(),
  titleRu: z.string().max(300).optional(),
  titleEn: z.string().max(300).optional(),
  contentUa: z.string().max(50000).optional(),
  contentRu: z.string().max(50000).optional(),
  contentEn: z.string().max(50000).optional(),
  metaTitleUa: z.string().max(300).nullish(),
  metaTitleRu: z.string().max(300).nullish(),
  metaTitleEn: z.string().max(300).nullish(),
  metaDescriptionUa: z.string().max(1000).nullish(),
  metaDescriptionRu: z.string().max(1000).nullish(),
  metaDescriptionEn: z.string().max(1000).nullish(),
  isActive: z.boolean().optional(),
  showInHeader: z.boolean().optional(),
  showInFooter: z.boolean().optional(),
  showInMobileMenu: z.boolean().optional(),
  showInQuickLinks: z.boolean().optional(),
  headerGroup: z.string().trim().max(60).nullish(),
  footerGroup: z.string().trim().max(60).nullish(),
  navLabelUa: z.string().trim().max(120).nullish(),
  navLabelRu: z.string().trim().max(120).nullish(),
  navLabelEn: z.string().trim().max(120).nullish(),
  sortOrder: z.number().int().optional(),
  coverImage: z.string().trim().max(500).nullish(),
  pageType: z.enum(["DEFAULT", "LANDING", "INFO"]).optional(),
  // CMS Phase 4. Blocks are accepted loosely here and hard-sanitized in
  // upsertPage via sanitizeBlocks(), which drops unknown types/fields and caps
  // sizes — so the DB only ever stores a safe, well-formed block array.
  blocks: z.array(z.record(z.unknown())).max(100).nullish(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
})

// GET /api/admin/pages — every editable page (merged canonical set + DB rows).
adminRouter.get("/pages", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { getAdminPages } = await import("../store/pages.js")
  const pages = await getAdminPages()
  res.json({ pages })
})

// GET /api/admin/pages/:slug — a single page for the editor.
adminRouter.get("/pages/:slug", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { getAdminPages } = await import("../store/pages.js")
  const pages = await getAdminPages()
  const page = pages.find((p) => p.slug === req.params.slug)
  if (!page) return res.status(404).json({ success: false, message: "Page not found." })
  res.json({ page })
})

// Upsert helper shared by PATCH (existing) and POST (create-or-update).
async function upsertPage(slug: string, body: z.infer<typeof pageUpsertSchema>, adminSub?: string) {
  const { PAGE_DEFINITIONS, sanitizeBlocks } = await import("../store/pages.js")
  const def = PAGE_DEFINITIONS.find((p) => p.slug === slug)

  // Normalize blocks once (safe, well-typed array or null) so create + update
  // both persist identical, sanitized JSON.
  const blocksProvided = body.blocks !== undefined
  const sanitizedBlocks = blocksProvided ? sanitizeBlocks(body.blocks) : undefined

  // publishedAt bookkeeping: stamp the first time a page becomes PUBLISHED.
  const statusProvided = body.status !== undefined
  const nowIfPublishing = body.status === "PUBLISHED" ? new Date() : null

  const result = await tryDb(
    (d) =>
      d.sitePage.upsert({
        where: { slug },
        create: {
          slug,
          titleUa: body.titleUa ?? def?.titleUa ?? "",
          titleRu: body.titleRu ?? def?.titleRu ?? "",
          titleEn: body.titleEn ?? def?.titleEn ?? "",
          contentUa: body.contentUa ?? "",
          contentRu: body.contentRu ?? "",
          contentEn: body.contentEn ?? "",
          metaTitleUa: body.metaTitleUa ?? null,
          metaTitleRu: body.metaTitleRu ?? null,
          metaTitleEn: body.metaTitleEn ?? null,
          metaDescriptionUa: body.metaDescriptionUa ?? null,
          metaDescriptionRu: body.metaDescriptionRu ?? null,
          metaDescriptionEn: body.metaDescriptionEn ?? null,
          isActive: body.isActive ?? true,
          showInHeader: body.showInHeader ?? false,
          showInFooter: body.showInFooter ?? false,
          showInMobileMenu: body.showInMobileMenu ?? false,
          showInQuickLinks: body.showInQuickLinks ?? false,
          headerGroup: body.headerGroup ?? null,
          footerGroup: body.footerGroup ?? null,
          navLabelUa: body.navLabelUa ?? null,
          navLabelRu: body.navLabelRu ?? null,
          navLabelEn: body.navLabelEn ?? null,
          sortOrder: body.sortOrder ?? 0,
          coverImage: body.coverImage ?? null,
          pageType: body.pageType ?? "DEFAULT",
          blocks: (sanitizedBlocks ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
          status: body.status ?? "PUBLISHED",
          publishedAt: (body.status ?? "PUBLISHED") === "PUBLISHED" ? new Date() : null,
        },
        update: {
          ...(body.titleUa !== undefined ? { titleUa: body.titleUa } : {}),
          ...(body.titleRu !== undefined ? { titleRu: body.titleRu } : {}),
          ...(body.titleEn !== undefined ? { titleEn: body.titleEn } : {}),
          ...(body.contentUa !== undefined ? { contentUa: body.contentUa } : {}),
          ...(body.contentRu !== undefined ? { contentRu: body.contentRu } : {}),
          ...(body.contentEn !== undefined ? { contentEn: body.contentEn } : {}),
          ...(body.metaTitleUa !== undefined ? { metaTitleUa: body.metaTitleUa ?? null } : {}),
          ...(body.metaTitleRu !== undefined ? { metaTitleRu: body.metaTitleRu ?? null } : {}),
          ...(body.metaTitleEn !== undefined ? { metaTitleEn: body.metaTitleEn ?? null } : {}),
          ...(body.metaDescriptionUa !== undefined ? { metaDescriptionUa: body.metaDescriptionUa ?? null } : {}),
          ...(body.metaDescriptionRu !== undefined ? { metaDescriptionRu: body.metaDescriptionRu ?? null } : {}),
          ...(body.metaDescriptionEn !== undefined ? { metaDescriptionEn: body.metaDescriptionEn ?? null } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.showInHeader !== undefined ? { showInHeader: body.showInHeader } : {}),
          ...(body.showInFooter !== undefined ? { showInFooter: body.showInFooter } : {}),
          ...(body.showInMobileMenu !== undefined ? { showInMobileMenu: body.showInMobileMenu } : {}),
          ...(body.showInQuickLinks !== undefined ? { showInQuickLinks: body.showInQuickLinks } : {}),
          ...(body.headerGroup !== undefined ? { headerGroup: body.headerGroup ?? null } : {}),
          ...(body.footerGroup !== undefined ? { footerGroup: body.footerGroup ?? null } : {}),
          ...(body.navLabelUa !== undefined ? { navLabelUa: body.navLabelUa ?? null } : {}),
          ...(body.navLabelRu !== undefined ? { navLabelRu: body.navLabelRu ?? null } : {}),
          ...(body.navLabelEn !== undefined ? { navLabelEn: body.navLabelEn ?? null } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
          ...(body.coverImage !== undefined ? { coverImage: body.coverImage ?? null } : {}),
          ...(body.pageType !== undefined ? { pageType: body.pageType } : {}),
          // Empty/cleared blocks persist as [] so the page falls back to text.
          ...(blocksProvided ? { blocks: (sanitizedBlocks ?? []) as unknown as Prisma.InputJsonValue } : {}),
          ...(statusProvided ? { status: body.status } : {}),
          // Only (re)stamp publishedAt when transitioning TO published.
          ...(statusProvided && nowIfPublishing ? { publishedAt: nowIfPublishing } : {}),
        },
      }),
    "admin.pages.upsert",
  )
  if (result.ok) await logAction(adminSub, "upsert", "page", slug)
  return result
}

// PATCH /api/admin/pages/:slug — update (creates the row if missing).
adminRouter.patch("/pages/:slug", requireAdmin, validateBody(pageUpsertSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await upsertPage(req.params.slug, req.body as z.infer<typeof pageUpsertSchema>, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  res.json({ page: result.value })
})

// POST /api/admin/pages — create a NEW manager page by slug. Rejects reserved
// slugs and duplicates so this endpoint never silently overwrites an existing
// page or shadows a system route.
const pageCreateSchema = pageUpsertSchema.extend({ slug: slugField })
adminRouter.post("/pages", requireAdmin, validateBody(pageCreateSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { slug, ...body } = req.body as z.infer<typeof pageCreateSchema>
  const { isReservedSlug } = await import("../store/pages.js")

  if (isReservedSlug(slug)) {
    return res.status(409).json({ success: false, message: "Цей слаг зарезервовано системним маршрутом." })
  }

  const existing = await tryDb((d) => d.sitePage.findUnique({ where: { slug } }), "admin.pages.slugCheck")
  if (!existing.ok) return dbUnavailable(res)
  if (existing.value) {
    return res.status(409).json({ success: false, message: `Сторінка зі слагом "${slug}" вже існує.` })
  }

  const result = await upsertPage(slug, body, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  res.status(201).json({ page: result.value })
})

// DELETE /api/admin/pages/:slug — soft archive (isActive=false) by default so a
// page is never lost by accident and can be restored from the editor. Pass
// ?hard=true to permanently remove a NON-system (manager-created) page. System
// pages (about, contacts, ...) can only ever be hidden, never hard-deleted.
adminRouter.delete("/pages/:slug", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const slug = req.params.slug
  const hard = req.query.hard === "true"
  const { PAGE_DEFINITIONS } = await import("../store/pages.js")
  const isSystem = PAGE_DEFINITIONS.some((p) => p.slug === slug)

  if (hard && !isSystem) {
    const result = await tryDb((d) => d.sitePage.delete({ where: { slug } }), "admin.pages.hardDelete")
    if (!result.ok) return res.status(404).json({ success: false, message: "Page not found or database unavailable." })
    await logAction(req.admin!.sub, "hardDelete", "page", slug)
    return res.json({ success: true, mode: "hard" })
  }

  // Soft archive. Upsert so a system page with no row yet can still be hidden.
  const result = await upsertPage(slug, { isActive: false }, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "archive", "page", slug)
  res.json({ success: true, mode: "soft", page: result.value })
})

// CMS Phase 4 lifecycle shortcuts. Each is a thin wrapper over upsertPage so the
// publishedAt bookkeeping + admin logging stay in one place.
//   POST /api/admin/pages/:slug/publish    -> status PUBLISHED + isActive true
//   POST /api/admin/pages/:slug/unpublish  -> status DRAFT (hidden from public)
//   POST /api/admin/pages/:slug/archive    -> status ARCHIVED + isActive false
adminRouter.post("/pages/:slug/publish", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await upsertPage(req.params.slug, { status: "PUBLISHED", isActive: true }, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "publish", "page", req.params.slug)
  res.json({ page: result.value })
})

adminRouter.post("/pages/:slug/unpublish", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await upsertPage(req.params.slug, { status: "DRAFT" }, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "unpublish", "page", req.params.slug)
  res.json({ page: result.value })
})

adminRouter.post("/pages/:slug/archive", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await upsertPage(req.params.slug, { status: "ARCHIVED", isActive: false }, req.admin!.sub)
  if (!result.ok) return dbUnavailable(res)
  await logAction(req.admin!.sub, "archive", "page", req.params.slug)
  res.json({ page: result.value })
})

/* ----------------------------- Settings ------------------------------ */

// GET /api/admin/settings — full settings object (DB overrides + fallbacks).
adminRouter.get("/settings", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { getSiteSettings } = await import("../store/settings.js")
  const settings = await getSiteSettings()
  res.json({ settings })
})

// PATCH /api/admin/settings — upsert allow-listed keys, returns merged settings.
adminRouter.patch("/settings", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = (req.body ?? {}) as Record<string, unknown>
  const { updateSiteSettings } = await import("../store/settings.js")
  const settings = await updateSiteSettings(body)
  if (settings === null) return dbUnavailable(res)
  await logAction(req.admin!.sub, "update", "settings", undefined, {})
  res.json({ settings })
})

/* ----------------------------- Homepage ------------------------------ */
// CMS Phase 3: editable homepage content. Featured categories are stored by
// slug only and the new-arrivals block only stores presentation settings — no
// product / price / media data is ever written here.

const homepageSingletonSchema = z.object({
  titleUa: z.string().max(2000).optional(),
  titleRu: z.string().max(2000).optional(),
  titleEn: z.string().max(2000).optional(),
  contentUa: z.string().max(5000).optional(),
  contentRu: z.string().max(5000).optional(),
  contentEn: z.string().max(5000).optional(),
  image: z.string().trim().max(500).nullish(),
  buttonTextUa: z.string().max(300).optional(),
  buttonTextRu: z.string().max(300).optional(),
  buttonTextEn: z.string().max(300).optional(),
  buttonUrl: z.string().trim().max(500).nullish(),
  data: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
})

const homepageConfigSchema = z.object({
  hero: homepageSingletonSchema.optional(),
  newArrivals: homepageSingletonSchema.optional(),
})

const homepageSectionTypeEnum = z.enum(["BENEFIT", "BLOCK", "FEATURED_CATEGORY"])

const homepageSectionCreateSchema = homepageSingletonSchema.extend({
  type: homepageSectionTypeEnum,
  key: z.string().trim().max(120).optional(),
  sortOrder: z.number().int().optional(),
})

const homepageSectionUpdateSchema = homepageSingletonSchema.extend({
  sortOrder: z.number().int().optional(),
})

// GET /api/admin/homepage — full homepage content (all sections, incl. hidden).
adminRouter.get("/homepage", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { getAdminHomepage } = await import("../store/homepage.js")
  const homepage = await getAdminHomepage()
  res.json({ homepage })
})

// PATCH /api/admin/homepage — upsert the singleton hero / new-arrivals blocks.
adminRouter.patch("/homepage", requireAdmin, validateBody(homepageConfigSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const body = req.body as z.infer<typeof homepageConfigSchema>
  const { upsertSingleton, HERO_KEY, NEW_ARRIVALS_KEY } = await import("../store/homepage.js")

  if (body.hero) {
    const hero = await upsertSingleton("HERO", HERO_KEY, body.hero)
    if (hero === null) return dbUnavailable(res)
  }
  if (body.newArrivals) {
    const na = await upsertSingleton("NEW_ARRIVALS", NEW_ARRIVALS_KEY, body.newArrivals)
    if (na === null) return dbUnavailable(res)
  }
  await logAction(req.admin!.sub, "update", "homepage", undefined, {})
  const { getAdminHomepage } = await import("../store/homepage.js")
  const homepage = await getAdminHomepage()
  res.json({ homepage })
})

// POST /api/admin/homepage/sections — create a repeatable section
// (benefit / text block / featured category).
adminRouter.post(
  "/homepage/sections",
  requireAdmin,
  validateBody(homepageSectionCreateSchema),
  async (req, res) => {
    const db = getPrisma()
    if (!db) return dbUnavailable(res)
    const { type, key, ...input } = req.body as z.infer<typeof homepageSectionCreateSchema>
    const { createSection } = await import("../store/homepage.js")

    // Featured categories are keyed by their (unique) category slug; other
    // section kinds get a generated key so many can coexist.
    let finalKey: string
    if (type === "FEATURED_CATEGORY") {
      const slug = (key ?? "").trim().toLowerCase()
      if (!slug) {
        return res.status(400).json({ success: false, message: "categorySlug is required." })
      }
      finalKey = slug
    } else {
      finalKey = `${type.toLowerCase()}_${randomUUID()}`
    }

    try {
      const section = await createSection(type, finalKey, input)
      if (section === null) return dbUnavailable(res)
      await logAction(req.admin!.sub, "create", "homepageSection", section.id, { type })
      return res.status(201).json({ section })
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return res.status(409).json({ success: false, message: "Ця категорія вже додана на головну." })
      }
      return dbUnavailable(res)
    }
  },
)

// PATCH /api/admin/homepage/sections/:id — update a repeatable section.
adminRouter.patch(
  "/homepage/sections/:id",
  requireAdmin,
  validateBody(homepageSectionUpdateSchema),
  async (req, res) => {
    const db = getPrisma()
    if (!db) return dbUnavailable(res)
    const { updateSection } = await import("../store/homepage.js")
    const section = await updateSection(req.params.id, req.body as z.infer<typeof homepageSectionUpdateSchema>)
    if (section === null) {
      return res.status(404).json({ success: false, message: "Section not found or database unavailable." })
    }
    await logAction(req.admin!.sub, "update", "homepageSection", req.params.id)
    res.json({ section })
  },
)

// DELETE /api/admin/homepage/sections/:id — soft archive by default; ?hard=true
// permanently removes the row.
adminRouter.delete("/homepage/sections/:id", requireAdmin, async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const hard = req.query.hard === "true"
  const { deleteSection } = await import("../store/homepage.js")
  const ok = await deleteSection(req.params.id, hard)
  if (!ok) return res.status(404).json({ success: false, message: "Section not found or database unavailable." })
  await logAction(req.admin!.sub, hard ? "hardDelete" : "archive", "homepageSection", req.params.id)
  res.json({ success: true, mode: hard ? "hard" : "soft" })
})

/* ------------------------------ Status ------------------------------- */

// GET /api/admin/status — storage mode + entity counts for the dashboard.
adminRouter.get("/status", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  const dbConfigured = env.dbConfigured
  if (!db) {
    return res.json({
      dbConfigured,
      dbReachable: false,
      source: "files",
      counts: { products: 0, orders: 0, users: 0 },
    })
  }
  const result = await tryDb(async (d) => {
    const [products, orders, users] = await Promise.all([d.product.count(), d.order.count(), d.user.count()])
    return { products, orders, users }
  }, "admin.status")
  if (!result.ok) {
    return res.json({
      dbConfigured,
      dbReachable: false,
      source: "files",
      counts: { products: 0, orders: 0, users: 0 },
    })
  }
  res.json({ dbConfigured, dbReachable: true, source: "database", counts: result.value })
})
