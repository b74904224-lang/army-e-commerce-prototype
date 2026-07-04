"use client"

import { ImageGrid } from "./image-grid"
import { ImageUploadButton } from "./image-upload-button"
import type { VariantGroup } from "./variant-options-editor"

interface VariantImagesEditorProps {
  groups: VariantGroup[]
  /** Map keyed by variant OPTION id -> ordered image URLs. */
  value: Record<string, string[]>
  onChange: (next: Record<string, string[]>) => void
  slug: string
}

/**
 * Per-variant photo manager. Builds one photo slot per variant option using the
 * variant groups defined above, so managers add photos to "Чорний", "Мультикам"
 * etc. without editing JSON. Photos are keyed by the option id.
 */
export function VariantImagesEditor({ groups, value, onChange, slug }: VariantImagesEditorProps) {
  const hasOptions = groups.some((g) => g.options.some((o) => o.id.trim()))

  function setForOption(optionId: string, images: string[]) {
    const next = { ...value }
    if (images.length > 0) next[optionId] = images
    else delete next[optionId]
    onChange(next)
  }

  if (!hasOptions) {
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
        Спочатку додайте варіанти (напр. кольори) у розділі «Варіанти» — тоді тут з&apos;являться слоти для фото
        кожного варіанта.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group, gi) => (
        <div key={gi} className="flex flex-col gap-4">
          <span className="text-sm font-medium">{group.labelUa || group.labelEn || group.id || `Група ${gi + 1}`}</span>
          {group.options
            .filter((o) => o.id.trim())
            .map((option) => {
              const images = value[option.id] ?? []
              const label = option.labelUa || option.labelEn || option.id
              return (
                <div key={option.id} className="flex flex-col gap-2 rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">{label}</span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{option.id}</code>
                  </div>
                  <ImageUploadButton
                    slug={slug}
                    multiple
                    label={`Завантажити фото для «${label}»`}
                    onUploaded={(urls) => setForOption(option.id, [...images, ...urls])}
                  />
                  <ImageGrid
                    images={images}
                    emptyLabel="Немає фото для цього варіанта."
                    onRemove={(index) => setForOption(option.id, images.filter((_, i) => i !== index))}
                    onMove={(index, delta) => {
                      const target = index + delta
                      if (target < 0 || target >= images.length) return
                      const next = [...images]
                      ;[next[index], next[target]] = [next[target], next[index]]
                      setForOption(option.id, next)
                    }}
                  />
                </div>
              )
            })}
        </div>
      ))}
    </div>
  )
}
