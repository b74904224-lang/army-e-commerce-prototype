"use client"

import { use } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft } from "lucide-react"
import { adminFetcher, type AdminProductDetail } from "@/lib/admin-api"
import { ProductForm } from "@/components/admin/product-form"

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, error, isLoading } = useSWR<{ product: AdminProductDetail }>(
    `/api/admin/products/${id}`,
    adminFetcher,
    { revalidateOnFocus: false },
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/admin/products"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          До списку товарів
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">Редагування товару</h1>
        {data?.product ? (
          <p className="text-sm text-muted-foreground">
            {data.product.titleUa} <span className="text-muted-foreground/70">/ {data.product.slug}</span>
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : error || !data?.product ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити товар. Можливо, його не існує або база даних недоступна.
        </p>
      ) : (
        <ProductForm product={data.product} />
      )}
    </div>
  )
}
