// Global site settings repository (key/value) with DATABASE-or-FALLBACK.
//
// Only a fixed allow-list of keys is exposed publicly. Unknown keys are ignored
// on write and never returned, so the settings surface stays predictable and
// safe. When the DB has no value for a key, the hardcoded default is used, so
// the storefront always renders valid contacts / socials.

import { withDb } from "../lib/db.js"

export const SETTING_KEYS = [
  "phone",
  "email",
  "addressUa",
  "addressRu",
  "addressEn",
  "workingHoursUa",
  "workingHoursRu",
  "workingHoursEn",
  "instagramUrl",
  "facebookUrl",
  "telegramUrl",
  "tiktokUrl",
  "logoUrl",
  "faviconUrl",
] as const

export type SettingKey = (typeof SETTING_KEYS)[number]
export type SiteSettings = Record<SettingKey, string>

// Fallback values mirror what the storefront historically hardcoded, so nothing
// shows blank before a manager saves anything.
export const SETTINGS_FALLBACK: SiteSettings = {
  phone: "+380 (68) 863-44-64",
  email: "info@armytak.com",
  addressUa: "Україна",
  addressRu: "Украина",
  addressEn: "Ukraine",
  workingHoursUa: "Пн–Пт 9:00–18:00",
  workingHoursRu: "Пн–Пт 9:00–18:00",
  workingHoursEn: "Mon–Fri 9:00–18:00",
  instagramUrl: "https://instagram.com/armytak",
  facebookUrl: "",
  telegramUrl: "https://t.me/armytak",
  tiktokUrl: "",
  logoUrl: "",
  faviconUrl: "",
}

interface SettingRow {
  key: string
  value: string
}

function isSettingKey(k: string): k is SettingKey {
  return (SETTING_KEYS as readonly string[]).includes(k)
}

/** Full settings object: DB overrides merged over the fallbacks. */
export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await withDb<SettingRow[] | null>(
    async (db) => (await db.siteSetting.findMany()) as unknown as SettingRow[],
    null,
    "settings.list",
  )
  const merged: SiteSettings = { ...SETTINGS_FALLBACK }
  for (const row of rows ?? []) {
    if (isSettingKey(row.key)) merged[row.key] = row.value
  }
  return merged
}

/**
 * Upserts the provided (allow-listed) keys. Returns the resulting merged
 * settings. Unknown keys are silently dropped.
 */
export async function updateSiteSettings(
  patch: Record<string, unknown>,
): Promise<SiteSettings | null> {
  const entries = Object.entries(patch).filter(([k]) => isSettingKey(k))
  const result = await withDb<boolean | null>(
    async (db) => {
      await db.$transaction(
        entries.map(([key, value]) =>
          db.siteSetting.upsert({
            where: { key },
            create: { key, value: String(value ?? "") },
            update: { value: String(value ?? "") },
          }),
        ),
      )
      return true
    },
    null,
    "settings.update",
  )
  if (result === null) return null
  return getSiteSettings()
}
