"use client"

import { useRef, useState } from "react"
import { Upload, X } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { MediaPicker } from "@/components/admin/media-picker"
import { adminUploadPageImages } from "@/lib/admin-api"

interface PageImageFieldProps {
  label: string
  value: string
  /** Upload folder slug (groups files under uploads/pages/{slug}/). */
  folder: string
  onChange: (url: string) => void
}

/**
 * Image picker for CMS page blocks. Uploads through the dedicated page-images
 * endpoint (kept separate from product photos) and shows a preview + clear
 * button. Managers never type URLs by hand.
 */
export function PageImageField({ label, value, folder, onChange }: PageImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    setBusy(true)
    setError(null)
    try {
      const uploaded = await adminUploadPageImages(folder.trim() || "misc", Array.from(fileList))
      const url = uploaded.map((u) => u.url).find(Boolean)
      if (url) onChange(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося завантажити фото.")
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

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
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit gap-2 bg-transparent"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {busy ? "Завантаження…" : value ? "Замінити фото" : "Завантажити фото"}
          </Button>
          <MediaPicker value={value} onChange={onChange} triggerLabel="З медіатеки" />
          {value ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit gap-1 text-muted-foreground hover:text-destructive"
              onClick={() => onChange("")}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Прибрати
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
