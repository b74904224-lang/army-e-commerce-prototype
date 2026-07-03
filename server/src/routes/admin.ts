// /api/admin — admin login + protected CRUD skeleton.
//
// SECURITY: every route below `/login` requires a valid ADMIN token via the
// requireAdmin guard, which also denies access entirely when no database is
// configured. There is no open/unauthenticated admin surface.

import { Router } from "express"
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
  status: z.enum(["NEW", "PROCESSING", "COMPLETED", "CANCELLED"]),
})

// PATCH /api/admin/orders/:id/status — change order status.
adminRouter.patch("/orders/:id/status", requireAdmin, validateBody(statusSchema), async (req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const { status } = req.body as z.infer<typeof statusSchema>
  const result = await tryDb(
    (d) => d.order.update({ where: { id: req.params.id }, data: { status } }),
    "admin.orders.status",
  )
  if (!result.ok) return res.status(404).json({ success: false, message: "Order not found or database unavailable." })
  await logAction(req.admin!.sub, "status", "order", req.params.id, { status })
  res.json({ order: result.value })
})

/* ------------------------------- Users ------------------------------- */

// GET /api/admin/users — list users (never returns password hashes).
adminRouter.get("/users", requireAdmin, async (_req, res) => {
  const db = getPrisma()
  if (!db) return dbUnavailable(res)
  const result = await tryDb(
    (d) =>
      d.user.findMany({
        select: { id: true, email: true, name: true, phone: true, role: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    "admin.users.list",
  )
  if (!result.ok) return dbUnavailable(res)
  res.json({ users: result.value })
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
