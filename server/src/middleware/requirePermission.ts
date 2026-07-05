// CMS Phase 5: permission guard. Use AFTER requireAdmin. Denies (403) unless the
// authenticated admin's role grants the given permission. ADMIN always passes.
//
// SAFETY: this only tightens access. If req.admin is somehow missing it denies.

import type { Request, Response, NextFunction } from "express"
import { roleHasPermission, type Permission } from "../lib/permissions.js"

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = req.admin?.role
    if (!role || !roleHasPermission(role, permission)) {
      return res.status(403).json({ success: false, message: "Недостатньо прав для цієї дії." })
    }
    next()
  }
}
