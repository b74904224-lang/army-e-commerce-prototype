"use client"

import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

/** The three localized values for one logical field (title/content/button). */
export interface LocalizedValue {
  ua: string
  ru: string
  en: string
}

interface LocalizedFieldsProps {
  label: string
  value: LocalizedValue
  onChange: (value: LocalizedValue) => void
  multiline?: boolean
  placeholder?: string
  idPrefix: string
}

const LANGS: { key: keyof LocalizedValue; tag: string }[] = [
  { key: "ua", tag: "UA" },
  { key: "ru", tag: "RU" },
  { key: "en", tag: "EN" },
]

/**
 * Renders three inputs (UA / RU / EN) for a single localized field. Keeps the
 * three language values grouped so the admin forms stay compact and consistent.
 */
export function LocalizedFields({
  label,
  value,
  onChange,
  multiline,
  placeholder,
  idPrefix,
}: LocalizedFieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="grid gap-3 md:grid-cols-3">
        {LANGS.map(({ key, tag }) => {
          const id = `${idPrefix}-${key}`
          return (
            <div key={key} className="flex flex-col gap-1">
              <Label htmlFor={id} className="text-xs text-muted-foreground">
                {tag}
              </Label>
              {multiline ? (
                <Textarea
                  id={id}
                  rows={3}
                  value={value[key]}
                  placeholder={placeholder}
                  onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                />
              ) : (
                <Input
                  id={id}
                  value={value[key]}
                  placeholder={placeholder}
                  onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
