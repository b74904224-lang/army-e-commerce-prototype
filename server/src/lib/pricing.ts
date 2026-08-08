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
 * groups. STRICT for products WITH groups — the request must contain:
 *   * exactly ONE selection for EVERY group (none skipped),
 *   * no duplicated groupId,
 *   * no unknown groupId,
 *   * an optionId that belongs to its group.
 * Anything else returns `null` and the item is rejected (HTTP 422) — frontend
 * validation is NOT trusted.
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

  const incoming = requested ?? []
  // Every group must be selected exactly once — no more, no less.
  if (incoming.length !== groups.length) return null

  const seenGroups = new Set<string>()
  const variants: PricedItemVariant[] = []
  const refs: VariantSelectionRef[] = []
  for (const v of incoming) {
    if (seenGroups.has(v.groupId)) return null // duplicated group
    const group = groups.find((g) => g.id === v.groupId)
    if (!group) return null // unknown group
    const option = group.options.find((o) => o.id === v.optionId)
    if (!option) return null // option not in this group
    seenGroups.add(group.id)
    variants.push({
      groupId: group.id,
      groupLabel: group.labelUa,
      optionId: option.id,
      optionLabel: option.labelUa,
    })
    refs.push({ groupId: group.id, optionId: option.id })
  }
  // seenGroups.size === incoming.length === groups.length and every group id
  // matched an existing group => every group is covered exactly once.
  return { variants, refs }
}

/** Injectable product lookup — production uses the DB-first repository. */
export type ProductLookup = (id: string) => Promise<Product | undefined>

/**
 * Recomputes an order's pricing from the authoritative catalog (DB-first).
 * Throws PricingError (→ HTTP 422) when any item is unknown, out of stock,
 * skips/duplicates a variant group or references unknown variant ids.
 */
export async function priceOrder(order: OrderInput): Promise<PricedOrder> {
  return priceOrderWith(order, getProductById)
}

/** Same as priceOrder with an injectable catalog (unit-testable, no DB). */
export async function priceOrderWith(
  order: OrderInput,
  lookup: ProductLookup,
): Promise<PricedOrder> {
  const invalidItems: string[] = []
  const items: PricedItem[] = []

  for (const requested of order.items) {
    const product = await lookup(requested.productId)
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

    // Human-readable summary is built from SERVER-authoritative labels whenever
    // the product has validated variants — the client string cannot spoof it.
    const variant =
      validated.variants.length > 0
        ? validated.variants.map((v) => `${v.groupLabel}: ${v.optionLabel}`).join(", ")
        : requested.variant || undefined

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

  // Quick orders have no delivery selection yet; charge no shipping up front.
  const shipping =
    order.type === "checkout" && order.delivery.type === "home" ? HOME_DELIVERY_FEE : 0

  // MIXED FIXED + REQUEST: as soon as ANY line is "Ціна за запитом" (price 0),
  // the order-level subtotal/total are UNKNOWN — never a partial sum of only
  // the known lines. 0 is the storewide "to be confirmed by manager" marker
  // (formatOrderTotal / Order.totalMode=REQUEST both key off it). Per-item
  // snapshots keep their own FIXED price / REQUEST state independently.
  const hasRequestItem = items.some((i) => i.price <= 0)
  const subtotal = hasRequestItem ? 0 : items.reduce((sum, i) => sum + i.lineTotal, 0)
  const total = hasRequestItem ? 0 : subtotal + shipping

  return { items, subtotal, shipping, total }
}
