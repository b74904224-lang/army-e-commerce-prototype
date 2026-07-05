// /api/admin/uploads — ADMIN-only image upload endpoint.
//
// SECURITY
//   * Mounted behind requireAdmin: an unauthenticated or non-admin caller gets
//     401/403 and never reaches the multer parser.
//   * Only image/jpeg, image/png and image/webp are accepted.
//   * Each file is capped at 10 MB and at most 12 files per request.
//   * Filenames are generated (UUID) — the client's name is never trusted, so
//     there is no path traversal or overwrite risk.
//
// PROCESSING
//   * Images are converted to WebP and resized to a max width of 2000px
//     (never enlarged) at quality 82 using sharp.
//   * If sharp fails for any reason, the original (validated) buffer is written
//     with its correct extension so an upload never hard-fails.

import { Router, type Request, type Response } from "express"
import multer, { MulterError } from "multer"
import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import rateLimit from "express-rate-limit"
import { requireAdmin } from "../middleware/requireAdmin.js"
import { requirePermission } from "../middleware/requirePermission.js"
import { PRODUCT_UPLOADS_DIR, PAGE_UPLOADS_DIR, MEDIA_UPLOADS_DIR, safeSlugFolder } from "../lib/uploads.js"
import { createMedia } from "../store/media.js"

export const uploadsRouter = Router()

const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB
const MAX_FILES = 12

// Accepted input types -> fallback extension when sharp conversion is skipped.
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many uploads, please slow down." },
})

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: MAX_FILES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) return cb(null, true)
    cb(new MulterError("LT_UNSUPPORTED_TYPE" as unknown as MulterError["code"], file.fieldname))
  },
})

/** Builds the public base URL for the uploaded file (proxy-aware). */
function publicBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim()
  if (configured) return configured.replace(/\/+$/, "")
  // Respects X-Forwarded-Proto/Host because index.ts sets `trust proxy`.
  return `${req.protocol}://${req.get("host")}`
}

// POST /api/admin/uploads/product-images
// multipart/form-data: files[] (one or more), slug (text, optional).
uploadsRouter.post(
  "/product-images",
  requireAdmin,
  uploadLimiter,
  (req: Request, res: Response) => {
    upload.array("files", MAX_FILES)(req, res, async (err: unknown) => {
      if (err) {
        if (err instanceof MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({ success: false, message: "Файл завеликий (максимум 10 МБ)." })
          }
          if ((err.code as string) === "LT_UNSUPPORTED_TYPE") {
            return res
              .status(415)
              .json({ success: false, message: "Дозволені лише зображення JPG, PNG або WEBP." })
          }
          return res.status(400).json({ success: false, message: `Помилка завантаження: ${err.message}` })
        }
        return res.status(400).json({ success: false, message: "Не вдалося обробити завантаження." })
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? []
      if (files.length === 0) {
        return res.status(400).json({ success: false, message: "Не вибрано жодного файлу." })
      }

      const slugFolder = safeSlugFolder((req.body as { slug?: string })?.slug)
      const destDir = path.join(PRODUCT_UPLOADS_DIR, slugFolder)
      try {
        await mkdir(destDir, { recursive: true })
      } catch {
        return res.status(500).json({ success: false, message: "Не вдалося створити теку для фото." })
      }

      // Lazily import sharp so a missing/broken native binary degrades to
      // storing the original file instead of crashing the whole endpoint.
      let sharp: typeof import("sharp").default | null = null
      try {
        sharp = (await import("sharp")).default
      } catch {
        sharp = null
      }

      const base = publicBaseUrl(req)
      const uploaded: { url: string; name: string }[] = []

      for (const file of files) {
        const id = randomUUID()
        let filename = `${id}.webp`
        let outputBuffer = file.buffer

        if (sharp) {
          try {
            outputBuffer = await sharp(file.buffer)
              .rotate() // respect EXIF orientation
              .resize({ width: 2000, withoutEnlargement: true })
              .webp({ quality: 82 })
              .toBuffer()
          } catch {
            // Fall back to the original buffer + its real extension.
            filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
            outputBuffer = file.buffer
          }
        } else {
          filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
        }

        try {
          await writeFile(path.join(destDir, filename), outputBuffer)
        } catch {
          return res.status(500).json({ success: false, message: "Не вдалося зберегти файл." })
        }

        uploaded.push({
          url: `${base}/uploads/products/${slugFolder}/${filename}`,
          name: file.originalname,
        })
      }

      res.status(201).json({ success: true, files: uploaded })
    })
  },
)

// POST /api/admin/uploads/page-images
// multipart/form-data: files[] (one or more), slug (text, optional).
//
// Identical safe pipeline as product-images (admin-only, image types only,
// size/count caps, generated filenames, WebP conversion with graceful sharp
// fallback) but stores under server/public/uploads/pages/{slug}/… served at
// /uploads/pages/{slug}/…. This keeps CMS page images fully separate from
// product photos — product upload logic above is left untouched.
uploadsRouter.post(
  "/page-images",
  requireAdmin,
  uploadLimiter,
  (req: Request, res: Response) => {
    upload.array("files", MAX_FILES)(req, res, async (err: unknown) => {
      if (err) {
        if (err instanceof MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({ success: false, message: "Файл завеликий (максимум 10 МБ)." })
          }
          if ((err.code as string) === "LT_UNSUPPORTED_TYPE") {
            return res
              .status(415)
              .json({ success: false, message: "Дозволені лише зображення JPG, PNG або WEBP." })
          }
          return res.status(400).json({ success: false, message: `Помилка завантаження: ${err.message}` })
        }
        return res.status(400).json({ success: false, message: "Не вдалося обробити завантаження." })
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? []
      if (files.length === 0) {
        return res.status(400).json({ success: false, message: "Не вибрано жодного файлу." })
      }

      const slugFolder = safeSlugFolder((req.body as { slug?: string })?.slug)
      const destDir = path.join(PAGE_UPLOADS_DIR, slugFolder)
      try {
        await mkdir(destDir, { recursive: true })
      } catch {
        return res.status(500).json({ success: false, message: "Не вдалося створити теку для фото." })
      }

      let sharp: typeof import("sharp").default | null = null
      try {
        sharp = (await import("sharp")).default
      } catch {
        sharp = null
      }

      const base = publicBaseUrl(req)
      const uploaded: { url: string; name: string }[] = []

      for (const file of files) {
        const id = randomUUID()
        let filename = `${id}.webp`
        let outputBuffer = file.buffer

        if (sharp) {
          try {
            outputBuffer = await sharp(file.buffer)
              .rotate()
              .resize({ width: 2000, withoutEnlargement: true })
              .webp({ quality: 82 })
              .toBuffer()
          } catch {
            filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
            outputBuffer = file.buffer
          }
        } else {
          filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
        }

        try {
          await writeFile(path.join(destDir, filename), outputBuffer)
        } catch {
          return res.status(500).json({ success: false, message: "Не вдалося зберегти файл." })
        }

        uploaded.push({
          url: `${base}/uploads/pages/${slugFolder}/${filename}`,
          name: file.originalname,
        })
      }

      res.status(201).json({ success: true, files: uploaded })
    })
  },
)

// POST /api/admin/uploads/media
// multipart/form-data: files[] (one or more), folder (text, optional).
//
// CMS Phase 5 Media Library uploader. Same hardened pipeline as above
// (admin-only + `media` permission, image types only, 10 MB / 12-file caps,
// generated filenames, WebP conversion with graceful sharp fallback) but stores
// under server/public/uploads/media/{folder}/… served at /uploads/media/…, and
// records a MediaAsset row per file. Completely separate from product photos.
uploadsRouter.post(
  "/media",
  requireAdmin,
  requirePermission("media"),
  uploadLimiter,
  (req: Request, res: Response) => {
    upload.array("files", MAX_FILES)(req, res, async (err: unknown) => {
      if (err) {
        if (err instanceof MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({ success: false, message: "Файл завеликий (максимум 10 МБ)." })
          }
          if ((err.code as string) === "LT_UNSUPPORTED_TYPE") {
            return res
              .status(415)
              .json({ success: false, message: "Дозволені лише зображення JPG, PNG або WEBP." })
          }
          return res.status(400).json({ success: false, message: `Помилка завантаження: ${err.message}` })
        }
        return res.status(400).json({ success: false, message: "Не вдалося обробити завантаження." })
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? []
      if (files.length === 0) {
        return res.status(400).json({ success: false, message: "Не вибрано жодного файлу." })
      }

      const folder = safeSlugFolder((req.body as { folder?: string })?.folder)
      const destDir = path.join(MEDIA_UPLOADS_DIR, folder)
      try {
        await mkdir(destDir, { recursive: true })
      } catch {
        return res.status(500).json({ success: false, message: "Не вдалося створити теку для медіа." })
      }

      let sharp: typeof import("sharp").default | null = null
      try {
        sharp = (await import("sharp")).default
      } catch {
        sharp = null
      }

      const base = publicBaseUrl(req)
      const uploaded: { id: string | null; url: string; name: string }[] = []

      for (const file of files) {
        const id = randomUUID()
        let filename = `${id}.webp`
        let outputBuffer = file.buffer
        let width: number | null = null
        let height: number | null = null

        if (sharp) {
          try {
            const pipeline = sharp(file.buffer)
              .rotate()
              .resize({ width: 2000, withoutEnlargement: true })
              .webp({ quality: 82 })
            outputBuffer = await pipeline.toBuffer()
            const meta = await sharp(outputBuffer).metadata()
            width = meta.width ?? null
            height = meta.height ?? null
          } catch {
            filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
            outputBuffer = file.buffer
          }
        } else {
          filename = `${id}.${ALLOWED_MIME[file.mimetype] ?? "img"}`
        }

        try {
          await writeFile(path.join(destDir, filename), outputBuffer)
        } catch {
          return res.status(500).json({ success: false, message: "Не вдалося зберегти файл." })
        }

        const url = `${base}/uploads/media/${folder}/${filename}`
        // Record metadata (best-effort; upload still succeeds if the DB write
        // fails, matching the graceful-degradation contract).
        const asset = await createMedia({
          url,
          filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: outputBuffer.length,
          width,
          height,
          folder,
        })
        uploaded.push({ id: asset?.id ?? null, url, name: file.originalname })
      }

      res.status(201).json({ success: true, files: uploaded })
    })
  },
)
