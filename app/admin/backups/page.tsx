"use client"

import { useState } from "react"
import { adminDownloadBackup } from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, DatabaseBackup, Download, FileJson, ShieldCheck } from "lucide-react"

export default function AdminBackupsPage() {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastDownload, setLastDownload] = useState<string | null>(null)

  async function download() {
    setError(null)
    setDownloading(true)
    try {
      await adminDownloadBackup()
      setLastDownload(new Date().toLocaleString("uk-UA"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося створити резервну копію.")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Резервні копії</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Експортуйте весь контент CMS одним JSON-файлом для збереження або перенесення.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <DatabaseBackup className="h-5 w-5 text-primary" />
            Експорт контенту
          </CardTitle>
          <CardDescription>
            Файл включає сторінки, пункти меню, метадані медіа, налаштування сайту та секції головної сторінки.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <FileJson className="h-4 w-4 text-primary" />
              Формат: JSON (читабельний, з відступами)
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Паролі та токени ніколи не включаються
            </li>
          </ul>
          <div className="flex items-center gap-3">
            <Button type="button" onClick={download} disabled={downloading} className="gap-2">
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Завантажити резервну копію
            </Button>
            {lastDownload ? (
              <span className="text-sm text-muted-foreground">Останній експорт: {lastDownload}</span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Порада</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Робіть резервну копію перед масовими змінами (імпорт товарів, редагування меню, оновлення сторінок).
            Зберігайте файл у надійному місці — він містить повний знімок контенту вашого магазину.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
