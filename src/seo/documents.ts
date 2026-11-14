import type { Media } from '@/payload-types'
import type { LinkableCollection } from '@/utilities/routes'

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

/** The document's own name: `title` on Pages and News, `name` on the rest. */
export const docTitle = (collection: SeoCollection, doc: SeoDoc): string | undefined => {
  const value = collection === 'pages' || collection === 'news' ? doc.title : doc.name
  return value ? tidy(value) : undefined
}

/** Description used when the editor leaves the SEO description empty. */
export const docDescription = (collection: SeoCollection, doc: SeoDoc): string | undefined => {
  const text =
    collection === 'news'
      ? doc.summary
      : collection === 'places' || collection === 'facilities'
        ? doc.summary || richTextToPlain(doc.description)
        : collection === 'events'
          ? richTextToPlain(doc.description)
          : undefined
  return text ? clip(text) : undefined
}

/** Photo used when the editor leaves the SEO image empty. */
export const docImage = (collection: SeoCollection, doc: SeoDoc): Rel<Media> => {
  if (collection === 'news') return doc.featuredImage
  const images = doc.images
  return Array.isArray(images) ? images[0] : images
}
