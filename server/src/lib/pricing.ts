// Server-side order pricing — the backend NEVER trusts prices/totals sent by
// the browser. It re-reads each product from the authoritative repository
// (PostgreSQL first, bundled file catalog as fallback), validates availability
// AND the selected variant ids, resolves the variant-aware unit price and
// recomputes subtotal / shipping / total authoritatively.
//
// Even if the browser sends `price: 1`, the stored order uses the real price
// resolved here (combination > option > base price > price-on-request).

import { getProductById } from "../store/products.js"
import type { Product } from "../data/products.js"
import { resolveVariantPrice, type VariantSelectionRef } from "./variantPricing.js"
import type { OrderInput } from "./validation.js"

/** Home (courier) delivery flat fee in UAH. Branch pickup is "by tariff" (0). */
export const HOME_DELIVERY_FEE = 80

export class PricingError extends Error {
  /** Items that could not be priced (missing from catalog, out of stock, or invalid variants). */
  invalidItems: string[]
  constructor(message: string, invalidItems: string[]) {
    super(message)
    this.name = "PricingError"
    this.invalidItems = invalidItems
  }
}

export interface PricedItemVariant {
  groupId: string
  groupLabel: string
  optionId: string
  optionLabel: string
}

export interface PricedItem {
  productId: string
  /** Product slug re-read from the catalog (authoritative, for DB mirroring). */
  productSlug: string
  name: string
  /** Authoritative unit price from the catalog (UAH). 0 = "Ціна за запитом". */
  price: number
  quantity: number
  lineTotal: number
  /** First product image (authoritative, for DB mirroring). */
  image?: string
  /** Human-readable variant summary (server-validated), e.g. "Колір: Olive Green". */
  variant?: string
  /** Server-validated variant selections (labels re-read from catalog). */
  variants?: PricedItemVariant[]
}

export interface PricedOrder {
  items: PricedItem[]
  subtotal: number
  shipping: number
  total: number
}

/**
 * Validates the requested variant selections against the product's variant
 * groups. Returns server-authoritative selections (labels re-read from the
 * catalog) or `null` when any selected groupId/optionId does not exist on the
 * product — such an item is rejected (the client sent tampered/stale data).
 *
 * Products WITHOUT variant groups keep the legacy tolerant behavior: any
 * incoming selections are preserved verbatim as informational labels.
 */
function validateSelections(
  product: Product,
  requested: OrderInput["items"][number]["variants"],
): { variants: PricedItemVariant[]; refs: VariantSelectionRef[] } | null {
  const groups = product.variants ?? []
  if (groups.length === 0) {
    const variants = (requested ?? []).map((v) => ({
      groupId: v.groupId,
      groupLabel: v.groupLabel,
      optionId: v.optionId,
      optionLabel: v.optionLabel,
    }))
    return { variants, refs: [] }
  }

  const variants: PricedItemVariant[] = []
  const refs: VariantSelectionRef[] = []
  for (const v of requested ?? []) {
    const group = groups.find((g) => g.id === v.groupId)
    if (!group) return null
    const option = group.options.find((o) => o.id === v.optionId)
    if (!option) return null
    variants.push({
      groupId: group.id,
      groupLabel: group.labelUa,
      optionId: option.id,
      optionLabel: option.labelUa,
    })
    refs.push({ groupId: group.id, optionId: option.id })
  }
  return { variants, refs }
}

/**
 * Recomputes an order's pricing from the authoritative catalog (DB-first).
 * Throws PricingError (→ HTTP 422) when any item is unknown, out of stock or
 * references variant ids the product does not have.
 */
export async function priceOrder(order: OrderInput): Promise<PricedOrder> {
  const invalidItems: string[] = []
  const items: PricedItem[] = []

  for (const requested of order.items) {
    const product = await getProductById(requested.productId)
    if (!product || !product.inStock) {
      invalidItems.push(requested.productId)
      continue
    }

    const validated = validateSelections(product, requested.variants)
    if (validated === null) {
      invalidItems.push(requested.productId)
      continue
    }

    const quantity = Math.max(1, Math.floor(requested.quantity))
    // Authoritative variant-aware unit price. The client-sent price is ignored.
    // null => "Ціна за запитом" (kept as 0, matching the legacy convention).
    const unitPrice =
      resolveVariantPrice(
        { price: product.price, variantPrices: product.variantPrices },
        validated.refs,
      ) ?? 0
    const lineTotal = unitPrice * quantity

    const variant =
      requested.variant ||
      (validated.variants.length > 0
        ? validated.variants.map((v) => `${v.groupLabel}: ${v.optionLabel}`).join(", ")
        : undefined)

    items.push({
      productId: product.id,
      productSlug: product.slug,
      name: product.name,
      price: unitPrice,
      quantity,
      lineTotal,
      ...(product.images?.[0] ? { image: product.images[0] } : {}),
      ...(variant ? { variant } : {}),
      ...(validated.variants.length > 0 ? { variants: validated.variants } : {}),
    })
  }

  if (invalidItems.length > 0 || items.length === 0) {
    throw new PricingError(
      "One or more items are unavailable or unknown.",
      invalidItems,
    )
  }

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0)
  // Quick orders have no delivery selection yet; charge no shipping up front.
  const shipping =
    order.type === "checkout" && order.delivery.type === "home" ? HOME_DELIVERY_FEE : 0
  const total = subtotal + shipping

  return { items, subtotal, shipping, total }
}
