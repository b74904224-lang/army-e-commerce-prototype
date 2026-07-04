// GET /api/categories — public catalog sections (array), matching the frontend
// `useCategories` hook. Serves active DB categories when available and falls
// back to the bundled file catalog otherwise, so the storefront always renders.

import { Router } from "express"
import { getPublicCategories } from "../store/categories.js"

export const categoriesRouter = Router()

categoriesRouter.get("/", async (_req, res, next) => {
  try {
    const categories = await getPublicCategories()
    res.json(categories)
  } catch (err) {
    next(err)
  }
})
