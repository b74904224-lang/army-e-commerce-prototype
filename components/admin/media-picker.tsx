"use client"

import { useState } from "react"
import useSWR from "swr"
import Image from "next/image"
import { adminGetMedia, type AdminMediaAsset } from "@/lib/admin-api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ImageIcon, Check, X } from "lucide-react"

/**
 * Reusable image picker that browses the CMS Media Library and returns the
 * selected asset URL. Falls back gracefully when the library is empty or the
 * API is unavailable — the caller can still type a URL manually.
 */
export function MediaPicker({
  value,
  onChange,
  triggerLabel = "Обрати з медіатеки",
}: {
  value: string
  onChange: (url: string) => void
  triggerLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string>(value)

  const { data, error, isLoading } = useSWR<AdminMediaAsset[]>(
    open ? "media-picker" : null,
    () => adminGetMedia(),
    { revalidateOnFocus: false },
  )
  const media = data ?? []

  function confirm() {
    onChange(selected)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setSelected(value)
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1 bg-transparent">
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Медіатека</DialogTitle>
          <DialogDescription>Оберіть зображення або вставте власне посилання.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Input
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            placeholder="https://…"
            aria-label="URL зображення"
          />
          {selected ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSelected("")}
              aria-label="Очистити"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
            Не вдалося завантажити медіатеку.
          </p>
        ) : null}

        <div className="max-h-[50vh] overflow-y-auto">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Завантаження…</p>
          ) : media.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Медіатека порожня. Завантажте файли в розділі «Медіа» або вставте URL вище.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {media.map((asset) => {
                const isActive = selected === asset.url
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setSelected(asset.url)}
                    className={`group relative aspect-square overflow-hidden rounded-md border-2 transition-colors ${
                      isActive ? "border-primary" : "border-border hover:border-primary/50"
                    }`}
                    aria-pressed={isActive}
                    aria-label={asset.originalName}
                  >
                    <Image
                      src={asset.url || "/placeholder.svg"}
                      alt={asset.altUa || asset.originalName}
                      fill
                      sizes="150px"
                      className="object-cover"
                    />
                    {isActive ? (
                      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" className="bg-transparent" onClick={() => setOpen(false)}>
            Скасувати
          </Button>
          <Button type="button" onClick={confirm}>
            Застосувати
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
