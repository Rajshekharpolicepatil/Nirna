import 'server-only'

import { cache } from 'react'
import type { Where } from 'payload'

import { getPayloadClient } from '@/auth/residentSession'
import type { Locale } from '@/i18n/config'
import { ANNOUNCEMENT_CATEGORIES } from '@/lib/development/announcements'
import type { AnnouncementText } from '@/payload-types'

/**
 * Data for the public announcement pages, the emergency banner and the homepage strip (Phase 3,
 * Stage 3.5). Every query runs with PUBLIC access: only published announcements whose time has come
 * are ever returned (checked on every request), never a draft or an internal field.
 */
const PUBLIC = { overrideAccess: false, user: null, fallbackLocale: false } as const
export const ARCHIVE_PER_PAGE = 10
const CATEGORY_VALUES = new Set<string>(ANNOUNCEMENT_CATEGORIES.map((c) => c.value))
const LIST_FIELDS = { title: true, slug: true, category: true, summary: true, liveFrom: true, expiresAt: true, issuedByRole: true } as const

export const announcementTexts = cache(async (locale: Locale): Promise<AnnouncementText> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'announcement-texts', locale, fallbackLocale: locale === 'kn' ? 'en' : 'kn', depth: 0 })
})

export type AnnouncementFilters = { category?: string; page: number }

export function cleanAnnouncementFilters(input: Record<string, string | string[] | undefined>): AnnouncementFilters {
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : undefined)
  const category = one(input.category)
  const page = Number(one(input.page) ?? '1')
  return { category: category && CATEGORY_VALUES.has(category) ? category : undefined, page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1 }
}

const notExpired = (now: string): Where => ({ or: [{ expiresAt: { exists: false } }, { expiresAt: { greater_than: now } }] })

/** Live announcements (started, not expired), newest first. */
export async function liveAnnouncements(locale: Locale, f: Pick<AnnouncementFilters, 'category'> = {}, limit = 50) {
  const payload = await getPayloadClient()
  const and: Where[] = [notExpired(new Date().toISOString())]
  if (f.category) and.push({ category: { equals: f.category } })
  const found = await payload.find({ collection: 'announcements', where: { and }, sort: '-liveFrom', limit, depth: 0, locale, select: LIST_FIELDS, ...PUBLIC })
  return found.docs
}

/** The history: expired announcements, most recently expired first. */
export async function archivedAnnouncements(locale: Locale, f: AnnouncementFilters) {
  const payload = await getPayloadClient()
  const and: Where[] = [{ expiresAt: { less_than_equal: new Date().toISOString() } }]
  if (f.category) and.push({ category: { equals: f.category } })
  return payload.find({ collection: 'announcements', where: { and }, sort: '-expiresAt', page: f.page, limit: ARCHIVE_PER_PAGE, depth: 0, locale, select: LIST_FIELDS, ...PUBLIC })
}

/** One visible announcement by its address (live or in the history), or null. */
export async function getAnnouncement(slug: string, locale: Locale) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'announcements', where: { slug: { equals: slug } }, limit: 1, depth: 0, locale, ...PUBLIC })
  return found.docs[0] ?? null
}
