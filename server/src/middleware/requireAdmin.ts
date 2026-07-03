// Admin guard. Rejects with 401/403 unless a valid ADMIN-scoped token is
// presented. Admin endpoints are NEVER left open: if the database (and thus
// admin auth) is not configured, requests are denied here too.

import type { Request, Response, NextFunction } from "express"
import { verifyAdminToken, isAdminAuthConfigured, type AdminJwtPayload } from "../lib/adminAuth.js"

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminJwtPayload
    }
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isAdminAuthConfigured()) {
    return res
      .status(403)
      .json({ success: false, message: "Admin access is not configured yet." })
  }

  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null
  if (!token) {
    return res.status(401).json({ success: false, message: "Admin authentication required" })
  }

  const payload = verifyAdminToken(token)
  if (!payload) {
    return res.status(403).json({ success: false, message: "Admin privileges required" })
  }

  req.admin = payload
  next()
}
