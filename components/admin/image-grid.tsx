"use client"

import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ImageGridProps {
  images: string[]
  /** Remove the image at index. */
  onRemove: (index: number) => void
  /** Move the image at index by delta (-1 up, +1 down). */
  onMove: (index: number, delta: number) => void
  /** When provided, shows a "set as main" action per image. */
  onSetMain?: (url: string) => void
  /** The current main image URL, highlighted with a badge. */
  mainImage?: string
  emptyLabel?: string
}

/**
 * Thumbnail grid with reorder / delete / (optional) set-as-main controls.
 * Uses a plain <img> on purpose: these are admin previews of cross-origin
 * backend URLs, so next/image remote config is unnecessary here.
 */
export function ImageGrid({ images, onRemove, onMove, onSetMain, mainImage, emptyLabel }: ImageGridProps) {
  if (images.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
        {emptyLabel ?? "Немає фото. Скористайтеся кнопкою завантаження вище."}
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {images.map((url, index) => {
        const isMain = Boolean(mainImage) && url === mainImage
        return (
          <li
            key={`${url}-${index}`}
            className={cn(
              "group relative flex flex-col overflow-hidden rounded-md border bg-card",
              isMain ? "border-primary ring-1 ring-primary" : "border-border",
            )}
          >
            <div className="relative aspect-square w-full bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url || "/placeholder.svg"}
                alt={`Фото ${index + 1}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              {isMain ? (
                <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
                  Головне
                </span>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-1 p-1">
              <div className="flex items-center gap-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                  aria-label="Пересунути раніше"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={index === images.length - 1}
                  onClick={() => onMove(index, 1)}
                  aria-label="Пересунути пізніше"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex items-center gap-0.5">
                {onSetMain && !isMain ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => onSetMain(url)}
                    aria-label="Зробити головним фото"
                    title="Зробити головним"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => onRemove(index)}
                  aria-label="Видалити фото"
                  title="Видалити"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
