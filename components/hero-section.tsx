"use client"

import { motion } from "framer-motion"
import { useStore } from "@/lib/store-context"
import { useHomepage, pickLang } from "@/lib/use-homepage"
import { routes } from "@/lib/site-routes"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

const translations = {
  ua: {
    title: "Спорядження для ваших пригод",
    subtitle: "Професійне тактичне та туристичне спорядження українського виробництва у стилі Minimalism Outdoor",
    cta: "Переглянути каталог"
  },
  ru: {
    title: "Снаряжение для ваших приключений",
    subtitle: "Профессиональное тактическое и туристическое снаряжение украинского производства в стиле Minimalism Outdoor",
    cta: "Посмотреть каталог"
  },
  en: {
    title: "Equipment for Your Adventures",
    subtitle: "Professional tactical and outdoor equipment made in Ukraine in Minimalism Outdoor style",
    cta: "View Catalog"
  }
}

export function HeroSection() {
  const { language } = useStore()
  const { homepage } = useHomepage()
  const t = translations[language]
  const hero = homepage.hero

  // DB content overrides the static copy per-field; empty values fall back so
  // the hero always renders even with a partially-filled row.
  const title = pickLang(hero, "title", language) || t.title
  const subtitle = pickLang(hero, "content", language) || t.subtitle
  const cta = pickLang(hero, "buttonText", language) || t.cta
  const buttonUrl = hero?.buttonUrl?.trim() || routes.catalog
  const heroImage = hero?.image?.trim() || "/images/hero-outdoor.jpg"

  // Explicitly hidden by the manager (a row exists with isActive=false).
  if (hero && !hero.isActive) return null

  return (
    <section className="relative h-[70vh] min-h-[500px] max-h-[800px] overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0">
        <img
          src={heroImage || "/placeholder.svg"}
          alt="Outdoor camping scene with ARMY equipment"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-foreground/70 via-foreground/40 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="max-w-xl"
        >
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight text-balance"
          >
            {title}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-4 sm:mt-6 text-lg sm:text-xl text-white/80 leading-relaxed"
          >
            {subtitle}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="inline-block mt-6 sm:mt-8"
          >
            <Link
              href={buttonUrl}
              className="inline-flex items-center gap-2 px-6 sm:px-8 py-3 sm:py-4 bg-white text-foreground font-semibold text-sm sm:text-base uppercase tracking-wide hover:bg-secondary transition-colors"
            >
              {cta}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
