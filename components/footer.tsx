"use client"

import { useStore } from "@/lib/store-context"
import { routes } from "@/lib/site-routes"
import { useSiteSettings, useNavPages, useCustomNavItems, type CustomNavItem } from "@/lib/use-site-content"
import { FOOTER_GROUPS, footerGroupKey, footerGroupLabel, resolveNavLabel } from "@/lib/nav-groups"
import Link from "next/link"
import { Instagram, Facebook, Send, Mail, Phone, MapPin } from "lucide-react"

const translations = {
  ua: {
    description: "Професійне тактичне та туристичне спорядження українського виробництва у стилі Minimalism Outdoor.",
    navigation: "Навігація",
    home: "Головна",
    products: "Товари",
    about: "Про бренд",
    blog: "Блог",
    info: "Інформація",
    delivery: "Доставка і оплата",
    returns: "Обмін і повернення",
    privacy: "Політика конфіденційності",
    contact: "Контакти",
    address: "Київ, Україна",
    workingHours: "Пн-Пт: 9:00 - 18:00",
    quickLinks: "Швидкі посилання",
    rights: "Всі права захищено."
  },
  ru: {
    description: "Профессиональное тактическое и туристическое снаряжение украинского производства в стиле Minimalism Outdoor.",
    navigation: "Навигация",
    home: "Главная",
    products: "Товары",
    about: "О бренде",
    blog: "Блог",
    info: "Информация",
    delivery: "Доставка и оплата",
    returns: "Обмен и возврат",
    privacy: "Политика конфиденциальности",
    contact: "Контакты",
    address: "Киев, Украина",
    workingHours: "Пн-Пт: 9:00 - 18:00",
    quickLinks: "Быстрые ссылки",
    rights: "Все права защищены."
  },
  en: {
    description: "Professional tactical and outdoor equipment made in Ukraine in Minimalism Outdoor style.",
    navigation: "Navigation",
    home: "Home",
    products: "Products",
    about: "About",
    blog: "Blog",
    info: "Information",
    delivery: "Delivery & Payment",
    returns: "Returns & Exchange",
    privacy: "Privacy Policy",
    contact: "Contact",
    address: "Kyiv, Ukraine",
    workingHours: "Mon-Fri: 9:00 AM - 6:00 PM",
    quickLinks: "Quick links",
    rights: "All rights reserved."
  }
}

export function Footer() {
  const { language } = useStore()
  const t = translations[language]
  const { settings } = useSiteSettings()

  // Manager-created pages flagged for the footer (empty when API is off).
  const { pages: navPages } = useNavPages()
  const footerPages = navPages.filter((p) => p.showInFooter)
  const quickPages = navPages.filter((p) => p.showInQuickLinks)
  const navTitle = (p: (typeof navPages)[number]) => resolveNavLabel(p, language)

  // CMS Menu Builder links (additive), rendered alongside the built-in footer.
  const { groups: customNav } = useCustomNavItems()
  const customLabel = (item: CustomNavItem) =>
    (language === "ua" ? item.labelUa : language === "ru" ? item.labelRu : item.labelEn) ||
    item.labelUa ||
    item.url

  // Ungrouped footer pages join the built-in "Information" column; grouped ones
  // render as their own extra columns (in the canonical group order).
  const defaultFooterPages = footerPages.filter((p) => footerGroupKey(p.footerGroup) === "")
  const groupedFooterColumns = FOOTER_GROUPS.map((g) => ({
    group: g,
    pages: footerPages.filter((p) => footerGroupKey(p.footerGroup) === g.value),
  })).filter((col) => col.pages.length > 0)

  // DB-managed values with graceful fallbacks.
  const phone = settings?.phone?.trim() || "+380 (50) 123-45-67"
  const email = settings?.email?.trim() || "order@armytak.com"
  const address =
    (language === "ua" ? settings?.addressUa : language === "ru" ? settings?.addressRu : settings?.addressEn)?.trim() ||
    t.address
  const workingHours =
    (language === "ua"
      ? settings?.workingHoursUa
      : language === "ru"
        ? settings?.workingHoursRu
        : settings?.workingHoursEn
    )?.trim() || t.workingHours

  // Social links: only render when configured.
  const socials = [
    { url: settings?.instagramUrl?.trim(), icon: Instagram, label: "Instagram" },
    { url: settings?.facebookUrl?.trim(), icon: Facebook, label: "Facebook" },
    { url: settings?.telegramUrl?.trim(), icon: Send, label: "Telegram" },
  ].filter((s) => s.url)

  return (
    <footer className="bg-foreground text-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <h2 className="text-2xl font-bold mb-4">ARMY</h2>
            <p className="text-background/70 leading-relaxed mb-6">
              {t.description}
            </p>
            {socials.length > 0 && (
              <div className="flex gap-4">
                {socials.map((s) => {
                  const Icon = s.icon
                  return (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-background/10 hover:bg-background/20 rounded transition-colors"
                      aria-label={s.label}
                    >
                      <Icon className="w-5 h-5" />
                    </a>
                  )
                })}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div>
            <h3 className="font-semibold mb-4">{t.navigation}</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href={routes.home}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.home}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.catalog}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.products}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.about}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.about}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.blog}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.blog}
                </Link>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div>
            <h3 className="font-semibold mb-4">{t.info}</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href={routes.deliveryPayment}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.delivery}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.returns}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.returns}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.privacyPolicy}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.privacy}
                </Link>
              </li>
              <li>
                <Link
                  href={routes.contacts}
                  className="text-background/70 hover:text-background transition-colors"
                >
                  {t.contact}
                </Link>
              </li>
              {defaultFooterPages.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={routes.page(p.slug)}
                    className="text-background/70 hover:text-background transition-colors"
                  >
                    {navTitle(p)}
                  </Link>
                </li>
              ))}
              {customNav.FOOTER.map((item) => (
                <li key={item.id}>
                  {item.openInNewTab ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-background/70 hover:text-background transition-colors"
                    >
                      {customLabel(item)}
                    </a>
                  ) : (
                    <Link
                      href={item.url}
                      className="text-background/70 hover:text-background transition-colors"
                    >
                      {customLabel(item)}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Manager-defined footer groups (extra columns) */}
          {groupedFooterColumns.map((col) => (
            <div key={col.group.value}>
              <h3 className="font-semibold mb-4">{footerGroupLabel(col.group.value, language)}</h3>
              <ul className="space-y-2">
                {col.pages.map((p) => (
                  <li key={p.slug}>
                    <Link
                      href={routes.page(p.slug)}
                      className="text-background/70 hover:text-background transition-colors"
                    >
                      {navTitle(p)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact */}
          <div>
            <h3 className="font-semibold mb-4">{t.contact}</h3>
            <ul className="space-y-3">
              <li className="flex items-center gap-3 text-background/70">
                <Phone className="w-5 h-5" />
                <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:text-background transition-colors">
                  {phone}
                </a>
              </li>
              <li className="flex items-center gap-3 text-background/70">
                <Mail className="w-5 h-5" />
                <a href={`mailto:${email}`} className="hover:text-background transition-colors">
                  {email}
                </a>
              </li>
              <li className="flex items-center gap-3 text-background/70">
                <MapPin className="w-5 h-5" />
                <span>{address}</span>
              </li>
            </ul>
            <p className="mt-4 text-sm text-background/50">{workingHours}</p>
          </div>
        </div>

        {/* Quick links (opt-in: manager-flagged pages and/or custom links) */}
        {(quickPages.length > 0 || customNav.QUICK_LINKS.length > 0) && (
          <nav
            aria-label={t.quickLinks}
            className="mt-12 pt-8 border-t border-background/10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
          >
            {quickPages.map((p) => (
              <Link
                key={p.slug}
                href={routes.page(p.slug)}
                className="text-sm text-background/60 hover:text-background transition-colors"
              >
                {navTitle(p)}
              </Link>
            ))}
            {customNav.QUICK_LINKS.map((item) =>
              item.openInNewTab ? (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-background/60 hover:text-background transition-colors"
                >
                  {customLabel(item)}
                </a>
              ) : (
                <Link
                  key={item.id}
                  href={item.url}
                  className="text-sm text-background/60 hover:text-background transition-colors"
                >
                  {customLabel(item)}
                </Link>
              ),
            )}
          </nav>
        )}

        {/* Bottom */}
        <div className="mt-12 pt-8 border-t border-background/10 text-center text-sm text-background/50">
          <p>© {new Date().getFullYear()} ARMY. {t.rights}</p>
        </div>
      </div>
    </footer>
  )
}
