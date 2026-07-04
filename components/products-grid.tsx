"use client"

import { motion } from "framer-motion"
import { useStore, type Product } from "@/lib/store-context"
import { useProducts } from "@/lib/use-products"
import { useHomepage, pickLang } from "@/lib/use-homepage"
import { formatPrice } from "@/lib/catalog"
import { routes } from "@/lib/site-routes"
import Link from "next/link"
import { ShoppingBag, SlidersHorizontal } from "lucide-react"

const translations = {
  ua: {
    newArrivals: "Новинки",
    popularProducts: "Популярні товари",
    addToCart: "В кошик",
    chooseOptions: "Обрати параметри",
    new: "Новинка"
  },
  ru: {
    newArrivals: "Новинки",
    popularProducts: "Популярные товары",
    addToCart: "В корзину",
    chooseOptions: "Выбрать параметры",
    new: "Новинка"
  },
  en: {
    newArrivals: "New Arrivals",
    popularProducts: "Popular Products",
    addToCart: "Add to Cart",
    chooseOptions: "Choose options",
    new: "New"
  }
}

interface ProductsGridProps {
  type: "new" | "popular"
}

export function ProductsGrid({ type }: ProductsGridProps) {
  const { language, addToCart } = useStore()
  const { products } = useProducts()
  const { homepage } = useHomepage()
  const t = translations[language]

  // New-arrivals block presentation settings (title/subtitle/count/visibility)
  // are manager-editable; the actual isNew products stay in /admin/new-arrivals.
  const naConfig = type === "new" ? homepage.newArrivals : null
  const naLimitRaw = naConfig?.data?.limit
  const naLimit =
    typeof naLimitRaw === "number" && Number.isFinite(naLimitRaw) && naLimitRaw > 0
      ? Math.floor(naLimitRaw)
      : null

  let filteredProducts =
    type === "new"
      ? products
          .filter((p) => p.isNew)
          .sort((a, b) => (a.newSortOrder ?? 0) - (b.newSortOrder ?? 0))
      : products.slice(0, 4)
  if (type === "new" && naLimit) filteredProducts = filteredProducts.slice(0, naLimit)

  // Section heading + optional subtitle (DB overrides fall back to static copy).
  const heading =
    type === "new"
      ? pickLang(naConfig, "title", language) || t.newArrivals
      : t.popularProducts
  const subtitle = type === "new" ? pickLang(naConfig, "content", language) : ""

  // Manager explicitly hid the new-arrivals block.
  if (type === "new" && naConfig && !naConfig.isActive) return null

  const getName = (product: Product) => {
    switch (language) {
      case "ua": return product.nameUa
      case "ru": return product.nameRu
      default: return product.name
    }
  }

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-2xl sm:text-3xl font-bold text-foreground text-center mb-3"
        >
          {heading}
        </motion.h2>
        {subtitle ? (
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-base text-muted-foreground text-center max-w-2xl mx-auto mb-10 sm:mb-12"
          >
            {subtitle}
          </motion.p>
        ) : (
          <div className="mb-10 sm:mb-12" />
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="group"
            >
              <Link
                href={routes.product(product.slug)}
                className="relative aspect-square overflow-hidden bg-muted w-full text-left block"
              >
                <img
                  src={product.images[0]}
                  alt={getName(product)}
                  loading="lazy"
                  decoding="async"
                  className={`w-full h-full transition-transform duration-500 group-hover:scale-105 ${
                    product.category === "roll-mats" ? "object-contain p-3 bg-card" : "object-cover"
                  }`}
                />
                {product.isNew && (
                  <span className="absolute top-2 left-2 px-2 py-1 bg-primary text-primary-foreground text-xs font-semibold uppercase tracking-wide">
                    {t.new}
                  </span>
                )}
              </Link>
              <div className="mt-3 space-y-2">
                <Link
                  href={routes.product(product.slug)}
                  className="block text-left"
                >
                  <h3 className="text-sm font-medium text-foreground line-clamp-2 hover:text-primary transition-colors">
                    {getName(product)}
                  </h3>
                </Link>
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-foreground">{formatPrice(product.price, language)}</span>
                    {product.originalPrice && (
                      <span className="text-sm text-muted-foreground line-through">{formatPrice(product.originalPrice, language)}</span>
                    )}
                  </div>
                  {product.variants && product.variants.length > 0 ? (
                    <Link
                      href={routes.product(product.slug)}
                      className="p-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                      aria-label={t.chooseOptions}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      onClick={() => addToCart(product)}
                      className="p-2 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                      aria-label={t.addToCart}
                    >
                      <ShoppingBag className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
