"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { CategoryForm } from "@/components/admin/category-form"

export default function NewCategoryPage() {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/categories"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        До списку категорій
      </Link>
      <CategoryForm />
    </div>
  )
}
