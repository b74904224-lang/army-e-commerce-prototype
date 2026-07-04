// GET /api/pages/:slug — public editable page content. Returns DB content when
// present & active, otherwise a shell with empty bodies so the storefront uses
// its own bundled fallback copy. Never 500s the public site.

import { Router } from "express"
import { getPublicPage } from "../store/pages.js"

export const pagesRouter = Router()

pagesRouter.get("/:slug", async (req, res, next) => {
  try {
    const page = await getPublicPage(req.params.slug)
    if (!page) return res.status(404).json({ success: false, message: "Page not found." })
    res.json({ page })
  } catch (err) {
    next(err)
  }
})
