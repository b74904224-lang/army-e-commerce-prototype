"use client"

// Admin block builder for CMS pages (Phase 4). Edits the ordered `blocks` array
// with add / remove / reorder / enable-toggle and per-type fields. A language
// switch controls which locale's text inputs are shown (UA / RU / EN), keeping
// the UI compact. The value is a plain PageBlock[] that the parent saves.

import { useState } from "react"
import {
  ChevronDown, ChevronUp, GripVertical, Plus, Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { useCategories } from "@/lib/use-categories"
import { PageImageField } from "@/components/admin/pages/page-image-field"
import {
  BLOCK_LABELS, createBlock, emptyBenefitItem,
  type BlockType, type Lang, type PageBlock,
} from "@/lib/page-blocks"

const LANG_TABS: { value: Lang; label: string }[] = [
  { value: "ua", label: "UA" },
  { value: "ru", label: "RU" },
  { value: "en", label: "EN" },
]

const ADD_TYPES: BlockType[] = ["heading", "text", "image", "button", "faq", "benefits", "productGrid"]

const suffixOf = (lang: Lang) => (lang === "ua" ? "Ua" : lang === "ru" ? "Ru" : "En")

interface PageBlocksEditorProps {
  blocks: PageBlock[]
  onChange: (blocks: PageBlock[]) => void
  /** Upload folder slug for image blocks. */
  slug: string
}

export function PageBlocksEditor({ blocks, onChange, slug }: PageBlocksEditorProps) {
  const [lang, setLang] = useState<Lang>("ua")

  function updateBlock(id: string, patch: Partial<PageBlock>) {
    onChange(blocks.map((b) => (b.id === id ? ({ ...b, ...patch } as PageBlock) : b)))
  }

  function addBlock(type: BlockType) {
    onChange([...blocks, createBlock(type)])
  }

  function removeBlock(id: string) {
    onChange(blocks.filter((b) => b.id !== id))
  }

  function move(index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= blocks.length) return
    const next = [...blocks]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-border p-0.5" role="tablist" aria-label="Мова контенту">
          {LANG_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={lang === t.value}
              onClick={() => setLang(t.value)}
              className={`rounded px-3 py-1 text-sm font-medium transition-colors ${
                lang === t.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Блоки показуються на сторінці зверху вниз. Порожні блоки ховаються.
        </p>
      </div>

      {blocks.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Ще немає блоків. Додайте перший блок нижче — або залиште порожнім, щоб показувати звичайний текст.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {blocks.map((block, index) => (
            <Card key={block.id} className={block.enabled ? "" : "opacity-60"}>
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 py-3">
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <span className="text-sm font-semibold text-foreground">{BLOCK_LABELS[block.type]}</span>
                </div>
                <div className="flex items-center gap-1">
                  <label className="mr-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Switch
                      checked={block.enabled}
                      onCheckedChange={(v) => updateBlock(block.id, { enabled: v })}
                    />
                    Активний
                  </label>
                  <Button
                    type="button" variant="ghost" size="icon" className="h-8 w-8"
                    disabled={index === 0} onClick={() => move(index, -1)} aria-label="Вгору"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button" variant="ghost" size="icon" className="h-8 w-8"
                    disabled={index === blocks.length - 1} onClick={() => move(index, 1)} aria-label="Вниз"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button" variant="ghost" size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeBlock(block.id)} aria-label="Видалити блок"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <BlockFields block={block} lang={lang} slug={slug} onChange={(patch) => updateBlock(block.id, patch)} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border p-3">
        <span className="text-sm text-muted-foreground">Додати блок:</span>
        {ADD_TYPES.map((type) => (
          <Button key={type} type="button" variant="outline" size="sm" className="gap-1 bg-transparent" onClick={() => addBlock(type)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {BLOCK_LABELS[type]}
          </Button>
        ))}
      </div>
    </div>
  )
}

/* --------------------------- Per-block fields --------------------------- */

function BlockFields({
  block, lang, slug, onChange,
}: {
  block: PageBlock
  lang: Lang
  slug: string
  onChange: (patch: Partial<PageBlock>) => void
}) {
  const sfx = suffixOf(lang)
  // Helper to read/write a localized `<field><Suffix>` value on the block.
  const locValue = (field: string) => (block as unknown as Record<string, string>)[`${field}${sfx}`] ?? ""
  const setLoc = (field: string, value: string) => onChange({ [`${field}${sfx}`]: value } as unknown as Partial<PageBlock>)

  switch (block.type) {
    case "heading":
      return (
        <>
          <Field label={`Текст заголовка (${sfx.toUpperCase()})`}>
            <Input value={locValue("text")} onChange={(e) => setLoc("text", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Розмір">
              <Select value={block.level} onValueChange={(v) => onChange({ level: v as "h1" | "h2" | "h3" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="h1">Великий (H1)</SelectItem>
                  <SelectItem value="h2">Середній (H2)</SelectItem>
                  <SelectItem value="h3">Малий (H3)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Вирівнювання">
              <AlignSelect value={block.align} onChange={(v) => onChange({ align: v })} />
            </Field>
          </div>
        </>
      )

    case "text":
      return (
        <>
          <Field label={`Текст (${sfx.toUpperCase()})`} hint="Кожен абзац з нового рядка.">
            <Textarea rows={6} value={locValue("text")} onChange={(e) => setLoc("text", e.target.value)} />
          </Field>
          <Field label="Вирівнювання">
            <AlignSelect value={block.align} onChange={(v) => onChange({ align: v })} />
          </Field>
        </>
      )

    case "image":
      return (
        <>
          <PageImageField label="Зображення" value={block.imageUrl} folder={slug} onChange={(url) => onChange({ imageUrl: url })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`Опис (alt, ${sfx.toUpperCase()})`}>
              <Input value={locValue("alt")} onChange={(e) => setLoc("alt", e.target.value)} />
            </Field>
            <Field label={`Підпис (${sfx.toUpperCase()})`}>
              <Input value={locValue("caption")} onChange={(e) => setLoc("caption", e.target.value)} />
            </Field>
          </div>
        </>
      )

    case "button":
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`Напис (${sfx.toUpperCase()})`}>
              <Input value={locValue("label")} onChange={(e) => setLoc("label", e.target.value)} />
            </Field>
            <Field label="Посилання (URL)" hint="Напр. /catalog або https://…">
              <Input value={block.url} onChange={(e) => onChange({ url: e.target.value })} />
            </Field>
          </div>
          <Field label="Стиль">
            <Select value={block.style} onValueChange={(v) => onChange({ style: v as "primary" | "secondary" })}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="primary">Основна</SelectItem>
                <SelectItem value="secondary">Другорядна</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </>
      )

    case "faq":
      return (
        <>
          <Field label={`Питання (${sfx.toUpperCase()})`}>
            <Input value={locValue("question")} onChange={(e) => setLoc("question", e.target.value)} />
          </Field>
          <Field label={`Відповідь (${sfx.toUpperCase()})`}>
            <Textarea rows={4} value={locValue("answer")} onChange={(e) => setLoc("answer", e.target.value)} />
          </Field>
        </>
      )

    case "benefits":
      return <BenefitsFields block={block} lang={lang} onChange={onChange} />

    case "productGrid":
      return <ProductGridFields block={block} lang={lang} onChange={onChange} />

    default:
      return null
  }
}

function BenefitsFields({
  block, lang, onChange,
}: {
  block: Extract<PageBlock, { type: "benefits" }>
  lang: Lang
  onChange: (patch: Partial<PageBlock>) => void
}) {
  const sfx = suffixOf(lang)
  const setItem = (index: number, field: string, value: string) => {
    const items = block.items.map((it, i) =>
      i === index ? { ...it, [`${field}${sfx}`]: value } : it,
    )
    onChange({ items })
  }
  const setItemIcon = (index: number, value: string) => {
    const items = block.items.map((it, i) => (i === index ? { ...it, icon: value } : it))
    onChange({ items })
  }

  return (
    <>
      <Field label={`Заголовок секції (${sfx.toUpperCase()})`}>
        <Input
          value={(block as unknown as Record<string, string>)[`title${sfx}`] ?? ""}
          onChange={(e) => onChange({ [`title${sfx}`]: e.target.value } as unknown as Partial<PageBlock>)}
        />
      </Field>
      <div className="flex flex-col gap-3">
        {block.items.map((it, i) => (
          <div key={i} className="rounded-md border border-border p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Пункт {i + 1}</span>
              <Button
                type="button" variant="ghost" size="sm"
                className="h-7 gap-1 text-muted-foreground hover:text-destructive"
                onClick={() => onChange({ items: block.items.filter((_, idx) => idx !== i) })}
              >
                <Trash2 className="h-3.5 w-3.5" /> Прибрати
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Заголовок (${sfx.toUpperCase()})`}>
                <Input value={(it as unknown as Record<string, string>)[`title${sfx}`] ?? ""} onChange={(e) => setItem(i, "title", e.target.value)} />
              </Field>
              <Field label="Іконка" hint="напр. shield, truck, star, check">
                <Input value={it.icon} onChange={(e) => setItemIcon(i, e.target.value)} />
              </Field>
            </div>
            <Field label={`Опис (${sfx.toUpperCase()})`}>
              <Textarea rows={2} value={(it as unknown as Record<string, string>)[`text${sfx}`] ?? ""} onChange={(e) => setItem(i, "text", e.target.value)} />
            </Field>
          </div>
        ))}
      </div>
      <Button
        type="button" variant="outline" size="sm" className="w-fit gap-1 bg-transparent"
        onClick={() => onChange({ items: [...block.items, emptyBenefitItem()] })}
      >
        <Plus className="h-3.5 w-3.5" /> Додати пункт
      </Button>
    </>
  )
}

function ProductGridFields({
  block, lang, onChange,
}: {
  block: Extract<PageBlock, { type: "productGrid" }>
  lang: Lang
  onChange: (patch: Partial<PageBlock>) => void
}) {
  const sfx = suffixOf(lang)
  const { categories } = useCategories()
  const nameOf = (c: (typeof categories)[number]) =>
    lang === "ua" ? c.nameUa : lang === "ru" ? c.nameRu : c.name

  return (
    <>
      <Field label={`Заголовок (${sfx.toUpperCase()})`}>
        <Input
          value={(block as unknown as Record<string, string>)[`title${sfx}`] ?? ""}
          onChange={(e) => onChange({ [`title${sfx}`]: e.target.value } as unknown as Partial<PageBlock>)}
        />
      </Field>
      <Field label="Категорія" hint="Показати товари обраної категорії (якщо не вказано конкретні коди).">
        <Select
          value={block.categorySlug || "__all__"}
          onValueChange={(v) => onChange({ categorySlug: v === "__all__" ? "" : v })}
        >
          <SelectTrigger><SelectValue placeholder="Усі категорії" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Усі категорії</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>{nameOf(c)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Коди товарів (slugs)" hint="Через кому або з нового рядка. Задає точний перелік та порядок.">
        <Textarea
          rows={3}
          value={block.productSlugs.join("\n")}
          onChange={(e) =>
            onChange({
              productSlugs: e.target.value
                .split(/[\n,]/)
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
      </Field>
      <Field label="Максимум товарів" hint="Порожнє — без обмеження.">
        <Input
          type="number"
          min={1}
          className="w-40"
          value={block.limit ?? ""}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10)
            onChange({ limit: Number.isFinite(n) && n > 0 ? n : null })
          }}
        />
      </Field>
    </>
  )
}

/* ------------------------------ Small bits ------------------------------ */

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-sm">{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

function AlignSelect({ value, onChange }: { value: "left" | "center"; onChange: (v: "left" | "center") => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as "left" | "center")}>
      <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="left">Ліворуч</SelectItem>
        <SelectItem value="center">По центру</SelectItem>
      </SelectContent>
    </Select>
  )
}
