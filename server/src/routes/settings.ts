// GET /api/settings — public global site settings (contacts, socials, ...).
// Always returns a complete object: DB overrides merged over safe fallbacks, so
// the storefront never renders blank contacts even without a database.

import { Router } from "express"
import { getSiteSettings } from "../store/settings.js"

export const settingsRouter = Router()

settingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getSiteSettings()
    res.json({ settings })
  } catch (err) {
    next(err)
  }
})
