import type { CollectionSlug } from 'payload'

import type { ModuleKey } from '@/access/permissions'

/**
 * Website content that follows the shared authoring workflow (User Management spec §4, §5):
 * drafts, Submit for review, the central Content Management view and the Trash. News follows its
 * own rules until Stage U3; Finance has its own approval (decision D4).
 */
export const CONTENT_COLLECTIONS = [
  // News (Stage U3): only articles written here (reporters, the Super Admin). Imported news has its
  // own approval ("Pending review" in News) and stays out of Content Management.
  { slug: 'news', module: 'news', titleField: 'title', label: 'News article', authoredOnly: true },
  { slug: 'events', module: 'events', titleField: 'name', label: 'Event' },
  { slug: 'places', module: 'places', titleField: 'name', label: 'Place' },
  { slug: 'facilities', module: 'facilities', titleField: 'name', label: 'Facility' },
  { slug: 'map-locations', module: 'map-locations', titleField: 'name', label: 'Map location' },
  { slug: 'important-contacts', module: 'important-contacts', titleField: 'role', label: 'Important phone number' },
  { slug: 'calendar-dates', module: 'calendar-dates', titleField: 'title', label: 'Calendar date' },
  { slug: 'development-projects', module: 'development-projects', titleField: 'title', label: 'Development project' },
  { slug: 'meetings', module: 'meetings', titleField: 'title', label: 'Meeting' },
  { slug: 'announcements', module: 'announcements', titleField: 'title', label: 'Announcement' },
] as const satisfies readonly { slug: CollectionSlug; module: ModuleKey; titleField: string; label: string; authoredOnly?: boolean }[]

/** News written on this site (not imported from an API or an RSS feed). */
export const AUTHORED_NEWS = ['reporter', 'admin'] as const

/** Does this record belong in Content Management? */
export const isIndexed = (slug: string, doc: Record<string, unknown>) =>
  slug !== 'news' || AUTHORED_NEWS.includes((doc.newsOrigin ?? 'admin') as never)

export type ContentSlug = (typeof CONTENT_COLLECTIONS)[number]['slug']

export const contentEntry = (slug: string) => CONTENT_COLLECTIONS.find((c) => c.slug === slug)

export const isContentSlug = (slug: unknown): slug is ContentSlug => CONTENT_COLLECTIONS.some((c) => c.slug === slug)

/** Where a record stands, as shown in Content Management. The order is the list's default order. */
export const CONTENT_STATES = [
  { value: 'pending', label: 'Pending review', order: 0 },
  { value: 'changes-requested', label: 'Changes requested', order: 1 },
  { value: 'draft', label: 'Draft', order: 2 },
  { value: 'published', label: 'Published', order: 3 },
  { value: 'trashed', label: 'In the Trash', order: 4 },
] as const

export type ContentState = (typeof CONTENT_STATES)[number]['value']
