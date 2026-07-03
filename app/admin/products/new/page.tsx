"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { ProductForm } from "@/components/admin/product-form"

export default function NewProductPage() {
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
        <h1 className="text-2xl font-semibold text-foreground">Новий товар</h1>
        <p className="text-sm text-muted-foreground">
          Заповніть поля та збережіть. Слаг має бути унікальним, назва українською — обов&apos;язковою.
        </p>
      </div>
      <ProductForm />
    </div>
  )
}
