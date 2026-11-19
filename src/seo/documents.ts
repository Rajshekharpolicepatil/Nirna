import type { Media } from '@/payload-types'
import { HOME_SLUG, type LinkableCollection } from '@/utilities/routes'

/**
 * Shared by the website's page metadata (`metadata.ts`) and the admin's "Auto-generate" buttons
 * (`generate.ts`), so both use the same fallbacks. No server-only imports: the Payload config
 * (and scripts) load this file too.
 */

/** Google shows about this many characters of a title before cutting it with "…". */
export const TITLE_MAX = 65

/** Collections with a public page and the shared `seo` group (see `fields/index.ts`). */
export type SeoCollection = LinkableCollection

type Rel<T> = T | number | string | null | undefined

/** Loose shape covering what any SEO collection may carry; uploads may be unpopulated ids. */
export type SeoDoc = {
  slug?: null | string
  title?: null | string
  name?: null | string
  summary?: null | string
  description?: unknown
  category?: null | string
  featuredImage?: Rel<Media>
  images?: Rel<Media>[] | Rel<Media> | null
  /** Pages: their content blocks. */
  layout?: unknown
  seo?: {
    title?: null | string
    description?: null | string
    image?: Rel<Media>
    noindex?: boolean | null
    canonicalUrl?: null | string
  } | null
  publishedAt?: null | string
  updatedAt?: null | string
  createdAt?: null | string
}

/** Collapses doubled spaces and trims; editors paste text with stray spaces. */
export const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Shortens to about what Google shows under a result, at a word boundary. */
export const clip = (text: string, max = 160) => {
  const clean = tidy(text)
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

/** Plain text of a Lexical rich-text value (for descriptions); empty when it isn't one. */
export const richTextToPlain = (value: unknown): string => {
  const parts: string[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const { text, children } = node as { text?: unknown; children?: unknown }
    if (typeof text === 'string') parts.push(text)
    if (Array.isArray(children)) {
      children.forEach(walk)
      parts.push(' ')
    }
  }
  walk((value as { root?: unknown } | null)?.root)
  return tidy(parts.join(''))
}

/** Add " | Site name" unless the title already has it or would get too long for Google. */
export const withSiteName = (title: string, siteName: string) => {
  const full = `${title} | ${siteName}`
  return !siteName || title.includes(siteName) || full.length > TITLE_MAX ? title : full
}

/** Text fields of page blocks that introduce the page (hero subtitle, intro text, rich text). */
const PAGE_TEXT_KEYS = ['subtitle', 'text', 'intro', 'description', 'content', 'richText'] as const

/**
 * A page's own introduction for its description: the first block text of at least 50 characters
 * (a heading-length line says too little), else the longest one found.
 */
export const pageText = (layout: unknown): string | undefined => {
  if (!Array.isArray(layout)) return undefined
  let longest = ''
  for (const block of layout) {
    if (!block || typeof block !== 'object') continue
    for (const key of PAGE_TEXT_KEYS) {
      const value = (block as Record<string, unknown>)[key]
      const text = typeof value === 'string' ? tidy(value) : richTextToPlain(value)
      if (text.length >= 50) return text
      if (text.length > longest.length) longest = text
    }
  }
  return longest || undefined
}

/** A page's first block photo (hero, about, media-and-text…), as stored (id or populated). */
export const pageImage = (layout: unknown): Rel<Media> => {
  if (!Array.isArray(layout)) return undefined
  for (const block of layout) {
    const image = block && typeof block === 'object' ? (block as { image?: Rel<Media> }).image : undefined
    if (image) return image
  }
  return undefined
}

/** The document's own name: `title` on Pages and News, `name` on the rest. */
export const docTitle = (collection: SeoCollection, doc: SeoDoc): string | undefined => {
  const value = collection === 'pages' || collection === 'news' ? doc.title : doc.name
  return value ? tidy(value) : undefined
}

/**
 * Description used when the editor leaves the SEO description empty. The homepage has none of its
 * own: it uses the site description from Site Settings.
 */
export const docDescription = (collection: SeoCollection, doc: SeoDoc, max = 160): string | undefined => {
  const text =
    collection === 'news'
      ? doc.summary
      : collection === 'places' || collection === 'facilities'
        ? doc.summary || richTextToPlain(doc.description)
        : collection === 'events'
          ? richTextToPlain(doc.description)
          : collection === 'pages' && doc.slug !== HOME_SLUG
            ? pageText(doc.layout)
            : undefined
  return text ? clip(text, max) : undefined
}

/**
 * Photo used when the editor leaves the SEO image empty. The homepage uses the default share image
 * from Site Settings.
 */
export const docImage = (collection: SeoCollection, doc: SeoDoc): Rel<Media> => {
  if (collection === 'news') return doc.featuredImage
  if (collection === 'pages') return doc.slug === HOME_SLUG ? undefined : pageImage(doc.layout)
  const images = doc.images
  return Array.isArray(images) ? images[0] : images
}
