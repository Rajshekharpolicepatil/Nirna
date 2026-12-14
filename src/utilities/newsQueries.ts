import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import type { NewsLocation } from '@/collections/news/options'
import type { Locale } from '@/i18n/config'
import type { News } from '@/payload-types'
import { getPreviewUser } from '@/utilities/preview'

/**
 * Public News queries. Every one runs with access control and no user, so the News access rule
 * applies: ONLY published articles (drafts, pending review, unpublished, archived and deleted
 * ones never come back). Articles without a headline in this language are left out — there is
 * no silent fallback to the other language.
 */
const client = cache(async () => getPayload({ config }))
const publicQuery = { overrideAccess: false, fallbackLocale: false } as const

const base = (locale: Locale, extra: Where[] = []): Where => ({
  and: [{ status: { equals: 'published' } }, { title: { exists: true } }, ...extra],
})

export type NewsFilters = {
  location?: NewsLocation
  category?: string
  q?: string
  page?: number
  limit: number
  /** Articles already shown elsewhere on the page (Featured), left out of every page of the list. */
  exclude?: number[]
}

export const getNewsList = cache(async (locale: Locale, f: NewsFilters) => {
  const extra: Where[] = []
  if (f.location) extra.push({ coverageLocation: { equals: f.location } })
  if (f.category) extra.push({ category: { equals: f.category } })
  if (f.exclude?.length) extra.push({ id: { not_in: f.exclude } })
  if (f.q)
    extra.push({
      or: [{ title: { like: f.q } }, { summary: { like: f.q } }, { sourceName: { like: f.q } }],
    })
  return (await client()).find({
    collection: 'news',
    locale,
    where: base(locale, extra),
    depth: 1,
    limit: f.limit,
    page: f.page ?? 1,
    sort: '-publishedAt',
    ...publicQuery,
  })
})

export const getFeaturedNews = cache(
  async (locale: Locale, location: NewsLocation | undefined, limit: number) =>
    (
      await (
        await client()
      ).find({
        collection: 'news',
        locale,
        where: base(locale, [
          { featured: { equals: true } },
          ...(location ? [{ coverageLocation: { equals: location } }] : []),
        ]),
        depth: 1,
        limit,
        sort: '-publishedAt',
        ...publicQuery,
      })
    ).docs,
)

export const getAnnouncements = cache(
  async (locale: Locale, limit: number) =>
    (
      await (
        await client()
      ).find({
        collection: 'news',
        locale,
        where: base(locale, [{ showAsAnnouncement: { equals: true } }]),
        depth: 0,
        limit,
        sort: '-publishedAt',
        ...publicQuery,
      })
    ).docs,
)

/** One article by address (an editor's preview may see the latest unpublished state). */
export const getNewsBySlug = cache(async (slug: string, locale: Locale) => {
  const user = await getPreviewUser()
  const result = await (
    await client()
  ).find({
    collection: 'news',
    where: { slug: { equals: slug } },
    locale,
    depth: 1,
    limit: 1,
    pagination: false,
    ...(user ? { overrideAccess: false, fallbackLocale: false, user } : publicQuery),
  })
  return (result.docs[0] as News | undefined) ?? null
})

export const getRelatedNews = cache(
  async (doc: Pick<News, 'id' | 'category' | 'coverageLocation'>, locale: Locale, limit: number) =>
    (
      await (
        await client()
      ).find({
        collection: 'news',
        locale,
        where: base(locale, [
          { id: { not_equals: doc.id } },
          {
            or: [
              { category: { equals: doc.category } },
              { coverageLocation: { equals: doc.coverageLocation } },
            ],
          },
        ]),
        depth: 1,
        limit,
        sort: '-publishedAt',
        ...publicQuery,
      })
    ).docs,
)

export const getUpcomingEvents = cache(async (locale: Locale, limit: number) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return (
    await (
      await client()
    ).find({
      collection: 'events',
      locale,
      where: {
        and: [
          { name: { exists: true } },
          {
            or: [
              { startDate: { greater_than_equal: today.toISOString() } },
              { endDate: { greater_than_equal: today.toISOString() } },
            ],
          },
        ],
      },
      depth: 0,
      limit,
      sort: 'startDate',
      ...publicQuery,
    })
  ).docs
})

/** Achievements (category "Achievement"), newest first; "Our Achievers" page and "Village Pride". */
export type AchieverFilters = { field?: string; year?: number; page?: number; limit: number }

export const getAchievers = cache(async (locale: Locale, f: AchieverFilters) => {
  const extra: Where[] = [{ category: { equals: 'achievement' } }]
  if (f.field) extra.push({ 'achievement.field': { equals: f.field } })
  if (f.year) extra.push({ 'achievement.year': { equals: f.year } })
  return (await client()).find({
    collection: 'news',
    locale,
    where: base(locale, extra),
    depth: 1,
    limit: f.limit,
    page: f.page ?? 1,
    sort: ['-achievement.year', '-publishedAt'],
    ...publicQuery,
  })
})

/** The years that have at least one published achievement (for the year filter), newest first. */
export const getAchievementYears = cache(async (locale: Locale) => {
  const { docs } = await (
    await client()
  ).find({
    collection: 'news',
    locale,
    where: base(locale, [
      { category: { equals: 'achievement' } },
      { 'achievement.year': { exists: true } },
    ]),
    depth: 0,
    limit: 500,
    pagination: false,
    select: { achievement: { year: true } },
    ...publicQuery,
  })
  const years = new Set(
    docs.map((d) => d.achievement?.year).filter((y): y is number => typeof y === 'number'),
  )
  return [...years].sort((a, b) => b - a)
})
