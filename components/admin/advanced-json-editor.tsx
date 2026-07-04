"use client"

import { useState } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

interface AdvancedJsonEditorProps {
  /** Returns the current friendly-state value serialized as pretty JSON. */
  compute: () => string
  /** "array" or "object" — used to validate before applying. */
  expect: "array" | "object"
  /** Called with the parsed JSON when the user applies valid input. */
  onApply: (parsed: unknown) => void
}

/**
 * Optional escape hatch: edit a field as raw JSON. Hidden by default. The
 * friendly UI above remains the source of truth — this just lets a power user
 * paste JSON and push it back into that state.
 */
export function AdvancedJsonEditor({ compute, expect, onApply }: AdvancedJsonEditorProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(false)

  function toggle() {
    if (!open) {
      setText(compute())
      setError(null)
      setApplied(false)
    }
    setOpen((v) => !v)
  }

  function reseed() {
    setText(compute())
    setError(null)
    setApplied(false)
  }

  function apply() {
    setApplied(false)
    let parsed: unknown
    try {
      parsed = JSON.parse(text.trim() || (expect === "array" ? "[]" : "{}"))
    } catch {
      setError("Некоректний JSON.")
      return
    }
    if (expect === "array" && !Array.isArray(parsed)) {
      setError("Очікується JSON-масив.")
      return
    }
    if (expect === "object" && (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))) {
      setError("Очікується JSON-об'єкт.")
      return
    }
    setError(null)
    setApplied(true)
    onApply(parsed)
  }

  return (
    <div className="rounded-md border border-dashed border-border">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        Advanced JSON (необов&apos;язково)
      </button>
      {open ? (
        <div className="flex flex-col gap-2 px-3 pb-3">
          <Textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="font-mono text-xs"
            spellCheck={false}
          />
          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {applied ? <p className="text-xs text-primary">Застосовано до полів вище.</p> : null}
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" className="bg-transparent" onClick={apply}>
              Застосувати JSON
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={reseed}>
              Оновити з полів
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
