import type { Payload, TypedUser } from 'payload'

import type { Media, News } from '@/payload-types'

export type DashboardArticle = {
  id: number
  title: string
  category: string
  location: string
  status: string
  date?: string
  image?: { src: string; alt: string }
  deleted: boolean
}

type Localized<T> = T | Record<string, T | null | undefined> | null | undefined

/** Title in the admin language, else the other language (dashboard only — not the public site). */
const pick = (value: Localized<string>, locale: string): string => {
  if (!value) return ''
  if (typeof value === 'string') return value
  return value[locale] || value.en || value.kn || ''
}

const toArticle = (doc: News, locale: string, labels: Labels): DashboardArticle => {
  const media = doc.featuredImage && typeof doc.featuredImage === 'object' ? (doc.featuredImage as Media) : null
  const src = media?.sizes?.thumbnail?.url || media?.url
  return {
    id: doc.id,
    title: pick(doc.title as Localized<string>, locale) || `#${doc.id}`,
    category: labels.category[doc.category] ?? doc.category,
    location: labels.location[doc.coverageLocation] ?? doc.coverageLocation,
    status: doc.status,
    date: doc.publishedAt ?? doc.updatedAt,
    image: src ? { src, alt: pick(media?.alt as Localized<string>, locale) } : undefined,
    deleted: Boolean(doc.deletedAt),
  }
}

type Labels = { category: Record<string, string>; location: Record<string, string> }

/**
 * The signed-in reporter's own articles, read WITH access control (the reporter's own rules),
 * so this can never show someone else's work.
 */
export async function getReporterArticles(payload: Payload, user: TypedUser, locale: string, labels: Labels) {
  const common = {
    collection: 'news' as const,
    overrideAccess: false,
    user,
    locale: 'all' as const,
    depth: 1,
    limit: 200,
    sort: '-updatedAt',
  }
  const [active, deleted] = await Promise.all([
    payload.find({ ...common, where: { author: { equals: user.id } } }),
    payload.find({
      ...common,
      trash: true,
      where: { and: [{ author: { equals: user.id } }, { deletedAt: { exists: true } }] },
    }),
  ])
  const articles = active.docs.map((d) => toArticle(d as News, locale, labels))
  return {
    articles,
    deleted: deleted.docs.map((d) => toArticle(d as News, locale, labels)),
  }
}
