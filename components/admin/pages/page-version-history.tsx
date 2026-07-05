"use client"

// CMS Phase 5: version history for a CMS page. Lists snapshots recorded before
// each save and lets an admin restore a previous version (which itself creates a
// new revision on the backend, so history is never lost).

import useSWR from "swr"
import { useState } from "react"
import {
  adminGetPageRevisions,
  adminRestorePageRevision,
  type AdminPageRevision,
} from "@/lib/admin-api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2, History, RotateCcw } from "lucide-react"

export function PageVersionHistory({ slug, onRestored }: { slug: string; onRestored: () => void }) {
  const { data, error, isLoading, mutate } = useSWR(
    ["page-revisions", slug],
    () => adminGetPageRevisions(slug),
    { revalidateOnFocus: false },
  )
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const revisions = data ?? []

  async function restore(rev: AdminPageRevision) {
    if (!confirm("Відновити цю версію сторінки? Поточний стан буде збережено в історії як нова версія.")) return
    setRestoringId(rev.id)
    setActionError(null)
    try {
      await adminRestorePageRevision(slug, rev.id)
      await mutate()
      onRestored()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Не вдалося відновити версію.")
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 space-y-0">
        <History className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <div>
          <CardTitle className="text-base">Історія версій</CardTitle>
          <CardDescription>Знімки зберігаються автоматично перед кожним збереженням</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-muted-foreground">Історія версій недоступна.</p>
        ) : isLoading ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Завантаження…</p>
        ) : revisions.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Ще немає збережених версій. Вони з&apos;являться після наступного збереження.
          </p>
        ) : (
          <>
            {actionError ? <p className="mb-3 text-sm text-destructive">{actionError}</p> : null}
            <ul className="flex flex-col divide-y divide-border">
              {revisions.map((rev, idx) => (
                <li key={rev.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      Версія від {new Date(rev.createdAt).toLocaleString("uk-UA")}
                      {idx === 0 ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">(остання)</span>
                      ) : null}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 gap-1 bg-transparent"
                    disabled={restoringId !== null}
                    onClick={() => restore(rev)}
                  >
                    {restoringId === rev.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCcw className="h-4 w-4" />
                    )}
                    Відновити
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
