// Public homepage endpoint.
//   GET /api/homepage — editable homepage content (hero, benefits, blocks,
//   featured categories, new-arrivals block settings).
//
// Returns ACTIVE sections when present. When the DB is unavailable it returns
// an all-empty payload so the storefront falls back to its bundled static copy.
// Never 500s the public site.

import { Router } from "express"
import { getPublicHomepage } from "../store/homepage.js"

export const homepageRouter = Router()

homepageRouter.get("/", async (_req, res, next) => {
  try {
    const homepage = await getPublicHomepage()
    res.json({ homepage })
  } catch (err) {
    next(err)
  }
})
