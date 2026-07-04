"use client"

import useSWR from "swr"
import { Loader2 } from "lucide-react"
import { adminFetcher, type AdminHomepage } from "@/lib/admin-api"
import { HeroEditor } from "@/components/admin/homepage/hero-editor"
import { NewArrivalsEditor } from "@/components/admin/homepage/new-arrivals-editor"
import { BenefitsEditor } from "@/components/admin/homepage/benefits-editor"
import { BlocksEditor } from "@/components/admin/homepage/blocks-editor"
import { FeaturedCategoriesEditor } from "@/components/admin/homepage/featured-categories-editor"

export default function AdminHomepagePage() {
  const { data, error, isLoading, mutate } = useSWR<{ homepage: AdminHomepage }>(
    "/api/admin/homepage",
    adminFetcher,
    { revalidateOnFocus: false },
  )

  const homepage = data?.homepage
  const reload = () => mutate()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  if (error || !homepage) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {error instanceof Error ? error.message : "Не вдалося завантажити контент головної. Перевірте підключення до бази даних."}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Головна сторінка</h1>
        <p className="text-sm text-muted-foreground">
          Керуйте банером, блоками, перевагами та вибраними категоріями. Порожні секції показують стандартний контент сайту.
        </p>
      </div>

      {/* key forces the uncontrolled editors to re-init when server data changes */}
      <HeroEditor key={`hero-${homepage.hero?.id ?? "new"}`} hero={homepage.hero} />
      <NewArrivalsEditor key={`na-${homepage.newArrivals?.id ?? "new"}`} newArrivals={homepage.newArrivals} />
      <BenefitsEditor benefits={homepage.benefits} onReload={reload} />
      <BlocksEditor blocks={homepage.blocks} onReload={reload} />
      <FeaturedCategoriesEditor featuredCategories={homepage.featuredCategories} onReload={reload} />
    </div>
  )
}
