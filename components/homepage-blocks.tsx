"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useStore } from "@/lib/store-context"
import { useHomepage, pickLang } from "@/lib/use-homepage"

/**
 * Renders manager-created free-form text blocks (HomepageSection type "BLOCK").
 * Each block has a localized title + body, an optional image, and an optional
 * CTA. Blocks alternate image side for a bit of rhythm. Renders nothing when no
 * blocks are defined, so the static homepage is unaffected.
 */
export function HomepageBlocks() {
  const { language } = useStore()
  const { homepage } = useHomepage()
  const blocks = homepage.blocks

  if (blocks.length === 0) return null

  return (
    <section className="py-16 sm:py-20 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-16">
        {blocks.map((block, index) => {
          const title = pickLang(block, "title", language)
          const body = pickLang(block, "content", language)
          const cta = pickLang(block, "buttonText", language)
          const href = block.buttonUrl?.trim() || ""
          const image = block.image?.trim() || ""
          const reversed = index % 2 === 1

          return (
            <motion.div
              key={block.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className={`grid grid-cols-1 gap-8 items-center ${image ? "lg:grid-cols-2" : ""}`}
            >
              {image ? (
                <div className={`relative aspect-[4/3] overflow-hidden bg-muted ${reversed ? "lg:order-2" : ""}`}>
                  <img src={image || "/placeholder.svg"} alt={title} className="w-full h-full object-cover" />
                </div>
              ) : null}
              <div className={image ? "" : "max-w-2xl mx-auto text-center"}>
                {title ? (
                  <h2 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight text-balance">
                    {title}
                  </h2>
                ) : null}
                {body ? (
                  <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed whitespace-pre-line">
                    {body}
                  </p>
                ) : null}
                {cta && href ? (
                  <Link
                    href={href}
                    className={`mt-6 inline-flex items-center gap-2 px-6 py-3 bg-foreground text-background font-semibold text-sm uppercase tracking-wide hover:opacity-90 transition-opacity ${image ? "" : "mx-auto"}`}
                  >
                    {cta}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : null}
              </div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
