// GET /api/products — returns the full catalog (array, matching the frontend
// `useProducts` SWR hook which expects Product[]).
//
// Reads through the product repository, which serves active PostgreSQL rows
// when a database is configured and reachable, and transparently falls back to
// the bundled file catalog otherwise. The public site therefore keeps working
// with or without a database.

import { Router } from "express"
import { getCatalog, getProductById } from "../store/products.js"

export const productsRouter = Router()

productsRouter.get("/", async (_req, res, next) => {
  try {
    const products = await getCatalog()
    res.json(products)
  } catch (err) {
    next(err)
  }
})

productsRouter.get("/:id", async (req, res, next) => {
  try {
    const product = await getProductById(req.params.id)
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" })
    }
    res.json(product)
  } catch (err) {
    next(err)
  }
})
