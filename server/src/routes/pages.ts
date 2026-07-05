// Public page endpoints.
//   GET /api/pages/nav      — active header/footer navigation pages (never 500s)
//   GET /api/pages/:slug    — public editable/CMS page content by slug
//
// Returns DB content when present & active, otherwise a shell (system pages) or
// 404 (unknown/inactive custom pages). Never 500s the public site.

import { Router } from "express"
import { getPublicPage, getNavPages } from "../store/pages.js"
import { getPublicNavigation } from "../store/navigation.js"

export const pagesRouter = Router()

// NOTE: /nav must be declared before /:slug so it is not captured as a slug.
pagesRouter.get("/nav", async (_req, res, next) => {
  try {
    const pages = await getNavPages()
    res.json({ pages })
  } catch (err) {
    next(err)
  }
})

// CMS Phase 5: custom navigation links (menu builder), grouped by placement.
// Additive — the storefront keeps its built-in links and appends these.
// Never 500s: returns empty groups if the DB is unavailable.
pagesRouter.get("/nav-items", async (_req, res) => {
  const items = await getPublicNavigation()
  res.json({ items })
})

pagesRouter.get("/:slug", async (req, res, next) => {
  try {
    const page = await getPublicPage(req.params.slug)
    if (!page) return res.status(404).json({ success: false, message: "Page not found." })
    res.json({ page })
  } catch (err) {
    next(err)
  }
})
