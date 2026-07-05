"use client"

import useSWR from "swr"
import { useRef, useState } from "react"
import {
  adminGetMedia,
  adminUploadMedia,
  adminUpdateMedia,
  adminDeleteMedia,
  type AdminMediaAsset,
} from "@/lib/admin-api"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { Loader2, Upload, Search, Copy, Check, Trash2, Archive, ArchiveRestore, Pencil } from "lucide-react"

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function AdminMediaPage() {
  const [includeArchived, setIncludeArchived] = useState(false)
  const swrKey = ["admin-media", includeArchived] as const
  const { data, error, isLoading, mutate } = useSWR(
    swrKey,
    () => adminGetMedia({ includeArchived }),
    { revalidateOnFocus: false },
  )

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<AdminMediaAsset | null>(null)

  const media = data ?? []
  const q = query.trim().toLowerCase()
  const filtered = q
    ? media.filter(
        (m) =>
          m.originalName.toLowerCase().includes(q) ||
          m.filename.toLowerCase().includes(q) ||
          m.folder.toLowerCase().includes(q),
      )
    : media

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploadError(null)
    setUploading(true)
    try {
      await adminUploadMedia(Array.from(files))
      await mutate()
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Не вдалося завантажити файли.")
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function copyUrl(asset: AdminMediaAsset) {
    try {
      await navigator.clipboard.writeText(asset.url)
      setCopiedId(asset.id)
      setTimeout(() => setCopiedId((c) => (c === asset.id ? null : c)), 1500)
    } catch {
      /* ignore */
    }
  }

  async function toggleArchive(asset: AdminMediaAsset) {
    await adminUpdateMedia(asset.id, { isArchived: !asset.isArchived })
    await mutate()
  }

  async function hardDelete(asset: AdminMediaAsset) {
    if (!confirm(`Видалити «${asset.originalName}» назавжди? Файл буде видалено з диска.`)) return
    await adminDeleteMedia(asset.id, { hard: true })
    await mutate()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Медіатека</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Централізоване сховище зображень. Копіюйте URL для використання в сторінках, банерах та меню.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="gap-2">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Завантажити
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          Не вдалося завантажити медіатеку. Переконайтеся, що база даних налаштована.
        </p>
      ) : null}
      {uploadError ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {uploadError}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук за назвою файлу або папкою"
            className="pl-9"
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant={includeArchived ? "default" : "outline"}
          onClick={() => setIncludeArchived((v) => !v)}
        >
          {includeArchived ? "Показано архів" : "Показати архів"}
        </Button>
      </div>

      {isLoading ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Завантаження…</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {media.length === 0 ? "Медіатека порожня. Завантажте перше зображення." : "Нічого не знайдено."}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map((asset) => (
            <Card key={asset.id} className="overflow-hidden">
              <div className="relative aspect-square bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset.url || "/placeholder.svg"} alt={asset.altUa || asset.originalName} className="h-full w-full object-cover" />
                {asset.isArchived ? (
                  <Badge variant="secondary" className="absolute left-2 top-2">
                    Архів
                  </Badge>
                ) : null}
              </div>
              <CardContent className="flex flex-col gap-2 p-3">
                <p className="truncate text-xs font-medium text-foreground" title={asset.originalName}>
                  {asset.originalName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {asset.width && asset.height ? `${asset.width}×${asset.height} · ` : ""}
                  {formatBytes(asset.size)}
                </p>
                <div className="flex flex-wrap gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 flex-1 gap-1 px-2 text-xs"
                    onClick={() => copyUrl(asset)}
                  >
                    {copiedId === asset.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    URL
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => setEditing(asset)}
                    aria-label="Редагувати alt-текст"
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => toggleArchive(asset)}
                    aria-label={asset.isArchived ? "Відновити" : "Архівувати"}
                  >
                    {asset.isArchived ? <ArchiveRestore className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                    onClick={() => hardDelete(asset)}
                    aria-label="Видалити назавжди"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <MediaEditDialog asset={editing} onClose={() => setEditing(null)} onSaved={() => mutate()} />
    </div>
  )
}

function MediaEditDialog({
  asset,
  onClose,
  onSaved,
}: {
  asset: AdminMediaAsset | null
  onClose: () => void
  onSaved: () => void
}) {
  const [altUa, setAltUa] = useState("")
  const [altRu, setAltRu] = useState("")
  const [altEn, setAltEn] = useState("")
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Sync local state whenever a new asset opens.
  const [lastId, setLastId] = useState<string | null>(null)
  if (asset && asset.id !== lastId) {
    setLastId(asset.id)
    setAltUa(asset.altUa)
    setAltRu(asset.altRu)
    setAltEn(asset.altEn)
    setErr(null)
  }

  async function save() {
    if (!asset) return
    setSaving(true)
    setErr(null)
    try {
      await adminUpdateMedia(asset.id, { altUa, altRu, altEn })
      onSaved()
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не вдалося зберегти.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={asset !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Alt-текст зображення</DialogTitle>
        </DialogHeader>
        {asset ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset.url || "/placeholder.svg"} alt={asset.originalName} className="h-16 w-16 rounded-md object-cover" />
              <p className="text-sm text-muted-foreground">{asset.originalName}</p>
            </div>
            {err ? <p className="text-sm text-destructive">{err}</p> : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="altUa">Alt (UA)</Label>
              <Input id="altUa" value={altUa} onChange={(e) => setAltUa(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="altRu">Alt (RU)</Label>
              <Input id="altRu" value={altRu} onChange={(e) => setAltRu(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="altEn">Alt (EN)</Label>
              <Input id="altEn" value={altEn} onChange={(e) => setAltEn(e.target.value)} />
            </div>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Скасувати
          </Button>
          <Button type="button" onClick={save} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Зберегти
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
