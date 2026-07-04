"use client"

import { use } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft } from "lucide-react"
import { adminFetcher, type AdminCategory } from "@/lib/admin-api"
import { CategoryForm } from "@/components/admin/category-form"

export default function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  // The list endpoint returns every category (incl. hidden), so we reuse it and
  // pick the one being edited — no dedicated single-get endpoint is required.
  const { data, error, isLoading } = useSWR<{ categories: AdminCategory[] }>(
    "/api/admin/categories",
    adminFetcher,
    { revalidateOnFocus: false },
  )

  const category = data?.categories.find((c) => c.id === id)

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/categories"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        До списку категорій
      </Link>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : error || !category ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити категорію. Можливо, її не існує або база даних недоступна.
        </p>
      ) : (
        <CategoryForm category={category} />
      )}
    </div>
  )
}
