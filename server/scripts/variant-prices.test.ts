// Standalone tests for variant-level pricing. No DB required.
// Run: pnpm test:variant-prices   (or: tsx scripts/variant-prices.test.ts)
//
// Covers (per review):
//   1. admin editor INHERIT -> FIXED workflow (no 0-bounce), FIXED round trip
//   2. combination / option / explicit-REQUEST resolution
//   3. strict server-side selection validation (missing / duplicated /
//      unknown group or option -> reject)
//   4. client-sent price is ignored (price: 1 -> real price)
//   5. mixed FIXED + REQUEST order -> UNKNOWN totals (never a partial sum)
//   6. legacy products without variantPrices behave exactly as before
//   7. admin API validation of variantPrices against variantOptions + pruning
//   8. server-authoritative human-readable variant summary (no spoofing)

import assert from "node:assert/strict"
import {
  resolveVariantPrice,
  combinationPriceKey,
  sanitizeVariantPrices,
  validateVariantPricesAgainstOptions,
  pruneVariantPrices,
} from "../src/lib/variantPricing.js"
import { priceOrderWith, PricingError, type ProductLookup } from "../src/lib/pricing.js"
import type { Product } from "../src/data/products.js"
import type { OrderInput } from "../src/lib/validation.js"
import {
  variantPricesFromJson,
  variantPricesToJson,
  validateVariantPriceRows,
  setRowMode,
  setRowPrice,
} from "../../lib/variant-prices-model.js"

let passed = 0
const ok = (name: string) => {
  passed++
  console.log(`  ✓ ${name}`)
}

/* ------------------------------ Fixtures -------------------------------- */

const COLOR = {
  id: "color",
  labelUa: "Колір",
  labelRu: "Цвет",
  labelEn: "Color",
  options: [
    { id: "black", labelUa: "Чорний", labelRu: "Чёрный", labelEn: "Black" },
    { id: "olive-green", labelUa: "Olive Green", labelRu: "Olive Green", labelEn: "Olive Green" },
  ],
}
const THICKNESS = {
  id: "thickness",
  labelUa: "Товщина",
  labelRu: "Толщина",
  labelEn: "Thickness",
  options: [
    { id: "12mm", labelUa: "12 мм", labelRu: "12 мм", labelEn: "12 mm" },
    { id: "15mm", labelUa: "15 мм", labelRu: "15 мм", labelEn: "15 mm" },
  ],
}

const baseProduct = {
  categoryUa: "Каремати",
  categoryRu: "Карематы",
  category: "roll-mats",
  description: "",
  descriptionUa: "",
  descriptionRu: "",
  specifications: {},
  specificationsUa: {},
  specificationsRu: {},
  images: ["/img/main.webp"],
  inStock: true,
}

/** army-l1-tactical: price depends on color + thickness (combination). */
const tactical: Product = {
  ...baseProduct,
  id: "army-l1-tactical",
  slug: "army-l1-tactical",
  name: "Army L1 tactical",
  nameUa: "Килим L1 тактичний",
  nameRu: "Ковёр L1 тактический",
  price: 0,
  variants: [COLOR, THICKNESS],
  variantPrices: {
    combination: {
      "color=black|thickness=15mm": 600,
      "color=olive-green|thickness=15mm": 645,
      "color=olive-green|thickness=12mm": 465,
      // black + 12mm has no price in the source price list -> EXPLICIT request
      "color=black|thickness=12mm": 0,
    },
  },
}

/** army-l1-standard: price depends ONLY on thickness (option-level). */
const standard: Product = {
  ...baseProduct,
  id: "army-l1-standard",
  slug: "army-l1-standard",
  name: "Army L1 standard",
  nameUa: "Килим L1 стандартний",
  nameRu: "Ковёр L1 стандартный",
  price: 0,
  variants: [COLOR, THICKNESS],
  variantPrices: {
    option: { "thickness=15mm": 526.44, "thickness=12mm": 487.08 },
  },
}

/** Legacy product: fixed base price, no variants, no variantPrices. */
const legacy: Product = {
  ...baseProduct,
  id: "army-l0",
  slug: "army-l0",
  name: "Army L0",
  nameUa: "Килимок L0",
  nameRu: "Коврик L0",
  price: 231,
}

const catalog = new Map<string, Product>(
  [tactical, standard, legacy].map((p) => [p.id, p]),
)
const lookup: ProductLookup = async (id) => catalog.get(id)

function makeOrder(items: OrderInput["items"]): OrderInput {
  return {
    type: "quick_order",
    customer: { name: "Тест Тестович", phone: "+380501234567" },
    delivery: { service: "not_required_for_quick_order", type: "not_required_for_quick_order" },
    payment: { method: "manager_confirmation" },
    items,
    totals: { subtotal: 1, shipping: 0, total: 1 }, // client totals are untrusted
    language: "ua",
    source: "buy_now_modal",
  }
}

const sel = (groupId: string, optionId: string) => ({
  groupId,
  groupLabel: groupId,
  optionId,
  optionLabel: optionId,
})

async function expectPricingError(order: OrderInput, name: string) {
  try {
    await priceOrderWith(order, lookup)
    assert.fail(`${name}: expected PricingError, order was accepted`)
  } catch (err) {
    assert.ok(err instanceof PricingError, `${name}: expected PricingError, got ${String(err)}`)
  }
  ok(name)
}

/* ----------------------- 1. Admin editor workflow ------------------------ */
{
  // INHERIT -> FIXED must yield an ENABLED empty field, not bounce to request.
  let state = variantPricesFromJson({})
  state = setRowMode(state, "option", "thickness=15mm", "fixed")
  assert.equal(state.option["thickness=15mm"].mode, "fixed")
  assert.equal(state.option["thickness=15mm"].price, "")
  ok("admin: INHERIT -> FIXED keeps mode=fixed with empty price (no 0-bounce)")

  // Saving in that intermediate state is BLOCKED by validation…
  const groups = [COLOR, THICKNESS]
  assert.equal(validateVariantPriceRows(state, groups).length, 1)
  ok("admin: FIXED without a positive price fails save-validation")

  // …and never serializes a 0 for a FIXED row.
  assert.deepEqual(variantPricesToJson(state, groups), {})
  ok("admin: FIXED row without valid price is never written as 0")

  // Entering 526.44 passes validation and round-trips exactly.
  state = setRowPrice(state, "option", "thickness=15mm", "526.44")
  assert.equal(validateVariantPriceRows(state, groups).length, 0)
  const json = variantPricesToJson(state, groups)
  assert.deepEqual(json, { option: { "thickness=15mm": 526.44 } })
  const reloaded = variantPricesFromJson(json)
  assert.equal(reloaded.option["thickness=15mm"].mode, "fixed")
  assert.equal(reloaded.option["thickness=15mm"].price, "526.44")
  ok("admin: FIXED 526.44 round-trips (save -> reload -> same row)")

  // Explicit "За запитом" serializes as 0 and reloads as request mode.
  let reqState = setRowMode(variantPricesFromJson({}), "combination", "color=black|thickness=12mm", "request")
  const reqJson = variantPricesToJson(reqState, groups)
  assert.deepEqual(reqJson, { combination: { "color=black|thickness=12mm": 0 } })
  assert.equal(variantPricesFromJson(reqJson).combination["color=black|thickness=12mm"].mode, "request")
  ok("admin: explicit REQUEST row serializes as 0 and reloads as request")

  // Stale keys (variant removed from groups) are dropped on save.
  const staleState = variantPricesFromJson({ option: { "thickness=15mm": 100, "cover=multicam": 200 } })
  assert.deepEqual(variantPricesToJson(staleState, groups), { option: { "thickness=15mm": 100 } })
  ok("admin: stale keys of removed variants are dropped on save")
}

/* --------------------- 2. Price resolution semantics --------------------- */
{
  assert.equal(
    resolveVariantPrice(tactical, [sel("thickness", "15mm"), sel("color", "black")]),
    600,
  )
  ok("resolve: exact combination price (order-independent key)")

  assert.equal(resolveVariantPrice(standard, [sel("color", "black"), sel("thickness", "15mm")]), 526.44)
  assert.equal(resolveVariantPrice(standard, [sel("color", "olive-green"), sel("thickness", "15mm")]), 526.44)
  assert.equal(resolveVariantPrice(standard, [sel("color", "black"), sel("thickness", "12mm")]), 487.08)
  ok("resolve: option-level price, color does not change it")

  assert.equal(resolveVariantPrice(tactical, [sel("color", "black"), sel("thickness", "12mm")]), null)
  ok("resolve: explicit 0 => price-on-request (never inherits base)")

  assert.equal(resolveVariantPrice(legacy, []), 231)
  ok("resolve: legacy product without variantPrices returns base price")

  assert.equal(
    combinationPriceKey([sel("thickness", "15mm"), sel("color", "black")]),
    "color=black|thickness=15mm",
  )
  ok("resolve: combination key is canonical (sorted by groupId)")
}

/* ------------- 3. Strict server-side selection validation ---------------- */
await expectPricingError(
  makeOrder([{ productId: "army-l1-tactical", name: "x", price: 1, quantity: 1, variants: [sel("thickness", "15mm")] }]),
  "server: missing required variant group -> 422",
)
await expectPricingError(
  makeOrder([
    {
      productId: "army-l1-tactical",
      name: "x",
      price: 1,
      quantity: 1,
      variants: [sel("color", "black"), sel("color", "olive-green"), sel("thickness", "15mm")],
    },
  ]),
  "server: duplicated group -> 422",
)
await expectPricingError(
  makeOrder([
    {
      productId: "army-l1-tactical",
      name: "x",
      price: 1,
      quantity: 1,
      variants: [sel("color", "purple"), sel("thickness", "15mm")],
    },
  ]),
  "server: unknown option -> 422",
)
await expectPricingError(
  makeOrder([
    {
      productId: "army-l1-tactical",
      name: "x",
      price: 1,
      quantity: 1,
      variants: [sel("cover", "multicam"), sel("thickness", "15mm")],
    },
  ]),
  "server: unknown group -> 422",
)
await expectPricingError(
  makeOrder([{ productId: "army-l1-tactical", name: "x", price: 1, quantity: 1 }]),
  "server: no variants sent for a variant product -> 422",
)

/* --------------- 4. Authoritative price, tampering ignored --------------- */
{
  const order = makeOrder([
    {
      productId: "army-l1-standard",
      name: "hacked name",
      price: 1, // tampered client price
      quantity: 2,
      variant: "Колір: Фальшивий, Товщина: 1 мм", // tampered display string
      variants: [sel("color", "olive-green"), sel("thickness", "15mm")],
    },
  ])
  const priced = await priceOrderWith(order, lookup)
  assert.equal(priced.items[0].price, 526.44)
  assert.equal(priced.items[0].lineTotal, 1052.88)
  assert.equal(priced.subtotal, 1052.88)
  assert.equal(priced.total, 1052.88)
  ok("server: client price=1 ignored, real variant price used")

  assert.equal(priced.items[0].variant, "Колір: Olive Green, Товщина: 15 мм")
  ok("server: human-readable variant summary is server-authoritative")
}

/* --------------- 5. Mixed FIXED + REQUEST -> unknown totals --------------- */
{
  const order = makeOrder([
    { productId: "army-l0", name: "A", price: 1, quantity: 1 }, // fixed 231
    {
      productId: "army-l1-tactical",
      name: "B",
      price: 1,
      quantity: 1,
      variants: [sel("color", "black"), sel("thickness", "12mm")], // explicit request
    },
  ])
  const priced = await priceOrderWith(order, lookup)
  assert.equal(priced.items[0].price, 231) // per-item snapshot keeps FIXED
  assert.equal(priced.items[1].price, 0) // per-item snapshot keeps REQUEST
  assert.equal(priced.subtotal, 0) // order totals are UNKNOWN, not 231
  assert.equal(priced.total, 0)
  ok("server: mixed FIXED + REQUEST order -> unknown subtotal/total (never partial sum)")
}

/* ------------------ 6. Legacy behavior fully preserved ------------------- */
{
  const order = makeOrder([{ productId: "army-l0", name: "A", price: 1, quantity: 3 }])
  const priced = await priceOrderWith(order, lookup)
  assert.equal(priced.items[0].price, 231)
  assert.equal(priced.subtotal, 693)
  assert.equal(priced.total, 693)
  ok("server: product without variantPrices prices exactly as before")
}

/* ------------------- 7. Admin API validation + pruning ------------------- */
{
  const options = [COLOR, THICKNESS]
  assert.deepEqual(
    validateVariantPricesAgainstOptions(sanitizeVariantPrices(tactical.variantPrices), options),
    [],
  )
  ok("adminApi: valid combination map passes validation")

  assert.ok(
    validateVariantPricesAgainstOptions({ option: { "cover=multicam": 100 } }, options).length > 0,
  )
  ok("adminApi: option key with unknown group rejected")

  assert.ok(
    validateVariantPricesAgainstOptions({ option: { "color=purple": 100 } }, options).length > 0,
  )
  ok("adminApi: option key with unknown option rejected")

  assert.ok(
    validateVariantPricesAgainstOptions({ combination: { "color=black": 100 } }, options).length > 0,
  )
  ok("adminApi: combination key missing a group rejected")

  assert.ok(
    validateVariantPricesAgainstOptions(
      { combination: { "color=black|color=olive-green": 100 } },
      options,
    ).length > 0,
  )
  ok("adminApi: combination key with duplicated group rejected")

  assert.ok(
    validateVariantPricesAgainstOptions(
      { combination: { "thickness=15mm|color=black": 100 } },
      options,
    ).length > 0,
  )
  ok("adminApi: non-canonical combination key order rejected")

  assert.ok(validateVariantPricesAgainstOptions({ option: { "thickness=15mm": 1 } }, []).length > 0)
  ok("adminApi: variantPrices on a product without variant groups rejected")

  assert.deepEqual(
    pruneVariantPrices(
      {
        option: { "thickness=15mm": 526.44, "cover=multicam": 999 },
        combination: { "color=black|thickness=15mm": 600, "color=black|cover=pixel": 777 },
      },
      options,
    ),
    { option: { "thickness=15mm": 526.44 }, combination: { "color=black|thickness=15mm": 600 } },
  )
  ok("adminApi: pruning keeps matching prices, drops stale keys")

  assert.deepEqual(sanitizeVariantPrices({ combination: { good: 10, bad: -5 }, junk: 1 }), {
    combination: { good: 10 },
  })
  ok("adminApi: sanitizer drops negative values and unknown sections")
}

console.log(`\nAll ${passed} variant-pricing tests passed.`)
