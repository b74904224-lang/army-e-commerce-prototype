"use client"

import { useRef, useState } from "react"
import { Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { adminUploadProductImages } from "@/lib/admin-api"

interface ImageUploadButtonProps {
  /** Product slug — groups uploaded files into a per-product folder. */
  slug: string
  /** Allow selecting more than one file at once. */
  multiple?: boolean
  /** Called with the public URLs of the newly uploaded images. */
  onUploaded: (urls: string[]) => void
  label: string
  disabled?: boolean
}

/**
 * A small file-picker button that uploads images to the ADMIN upload endpoint
 * and hands back their public URLs. Managers never type a URL by hand.
 */
export function ImageUploadButton({ slug, multiple, onUploaded, label, disabled }: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    if (!slug.trim()) {
      setError("Спочатку вкажіть слаг товару в розділі «Основне», потім завантажуйте фото.")
      if (inputRef.current) inputRef.current.value = ""
      return
    }
    setBusy(true)
    setError(null)
    try {
      const uploaded = await adminUploadProductImages(slug.trim(), Array.from(fileList))
      const urls = uploaded.map((u) => u.url).filter(Boolean)
      if (urls.length > 0) onUploaded(urls)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося завантажити фото.")
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit gap-2 bg-transparent"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {busy ? "Завантаження…" : label}
      </Button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
