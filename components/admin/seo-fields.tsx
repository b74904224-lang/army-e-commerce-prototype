"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export interface SeoValues {
  metaTitleUa: string
  metaTitleRu: string
  metaTitleEn: string
  metaDescriptionUa: string
  metaDescriptionRu: string
  metaDescriptionEn: string
}

interface SeoFieldsProps {
  value: SeoValues
  onChange: (next: SeoValues) => void
  /** Optional id prefix so multiple SEO blocks on one page keep unique ids. */
  idPrefix?: string
}

/**
 * Shared SEO editor used by product / category / page forms. All fields are
 * optional — when left blank the storefront falls back to the regular
 * title/description, so nothing ever renders empty.
 */
export function SeoFields({ value, onChange, idPrefix = "seo" }: SeoFieldsProps) {
  const set = (patch: Partial<SeoValues>) => onChange({ ...value, ...patch })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">SEO (необов&apos;язково)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-xs text-muted-foreground">
          Якщо поля порожні, використовуються звичайні назва та опис.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-mt-ua`}>Meta title (UA)</Label>
            <Input
              id={`${idPrefix}-mt-ua`}
              value={value.metaTitleUa}
              onChange={(e) => set({ metaTitleUa: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-mt-ru`}>Meta title (RU)</Label>
            <Input
              id={`${idPrefix}-mt-ru`}
              value={value.metaTitleRu}
              onChange={(e) => set({ metaTitleRu: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-mt-en`}>Meta title (EN)</Label>
            <Input
              id={`${idPrefix}-mt-en`}
              value={value.metaTitleEn}
              onChange={(e) => set({ metaTitleEn: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-md-ua`}>Meta description (UA)</Label>
            <Textarea
              id={`${idPrefix}-md-ua`}
              rows={2}
              value={value.metaDescriptionUa}
              onChange={(e) => set({ metaDescriptionUa: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-md-ru`}>Meta description (RU)</Label>
            <Textarea
              id={`${idPrefix}-md-ru`}
              rows={2}
              value={value.metaDescriptionRu}
              onChange={(e) => set({ metaDescriptionRu: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-md-en`}>Meta description (EN)</Label>
            <Textarea
              id={`${idPrefix}-md-en`}
              rows={2}
              value={value.metaDescriptionEn}
              onChange={(e) => set({ metaDescriptionEn: e.target.value })}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
