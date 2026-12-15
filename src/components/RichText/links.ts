import type { SerializedLinkNode } from '@payloadcms/richtext-lexical'

import type { Locale } from '@/i18n/config'
import { categoryOf, docPath, isLinkableCollection } from '@/utilities/routes'

import { devWarn } from './devWarn'

/** Web addresses a rich-text link may use; anything else (e.g. `javascript:`) becomes `#`. */
const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i

export type ResolvedLink = { href: string; internal: boolean; newTab: boolean }

/**
 * Where a rich-text link goes. Internal links need the linked document populated (the default
 * depth does that); an unpublished or deleted target, or one not populated, gives `#`.
 */
export const resolveLink = (node: SerializedLinkNode, locale: Locale): ResolvedLink => {
  const fields = node.fields ?? ({} as SerializedLinkNode['fields'])
  const newTab = Boolean(fields.newTab)

  if (fields.linkType === 'internal') {
    const { relationTo, value } = (fields.doc ?? {}) as { relationTo?: string; value?: unknown }
    const slug =
      value && typeof value === 'object' && 'slug' in value && typeof value.slug === 'string'
        ? value.slug
        : undefined
    if (!relationTo || !isLinkableCollection(relationTo) || !slug) {
      devWarn('internal link without a reachable document', { relationTo, value })
      return { href: '#', internal: true, newTab }
    }
    return { href: docPath(relationTo, slug, locale, categoryOf(value)), internal: true, newTab }
  }

  const url = typeof fields.url === 'string' ? fields.url.trim() : ''
  if (!SAFE_URL.test(url)) {
    if (url) devWarn('link address not allowed', url)
    return { href: '#', internal: false, newTab }
  }
  return { href: url, internal: url.startsWith('/') || url.startsWith('#'), newTab }
}
