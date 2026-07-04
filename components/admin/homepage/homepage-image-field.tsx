"use client"

import { X } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { ImageUploadButton } from "@/components/admin/image-upload-button"

interface HomepageImageFieldProps {
  label: string
  value: string | null
  /** Upload folder slug, e.g. "homepage-hero" (groups files server-side). */
  folder: string
  onChange: (url: string | null) => void
}

/**
 * Image picker for homepage sections: shows a preview, an upload button (reuses
 * the admin upload endpoint), and a clear button. Managers never type URLs.
 */
export function HomepageImageField({ label, value, folder, onChange }: HomepageImageFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded border border-border bg-muted">
          {value ? (
            <img src={value || "/placeholder.svg"} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
              Немає фото
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <ImageUploadButton
            slug={folder}
            label={value ? "Замінити фото" : "Завантажити фото"}
            onUploaded={(urls) => {
              if (urls[0]) onChange(urls[0])
            }}
          />
          {value ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit gap-1 text-muted-foreground hover:text-destructive"
              onClick={() => onChange(null)}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Прибрати
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
