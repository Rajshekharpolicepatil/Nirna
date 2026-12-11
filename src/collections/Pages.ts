import type { CollectionConfig } from 'payload'
import { hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'

import { pageBlocks } from '@/blocks'
import { reservedSlug, seoFields, slugField } from '@/fields'
import { ACCOUNT_PAGE_SLUGS } from '@/auth/paths'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'

/**
 * Website pages built from blocks. The page with slug "home" is the homepage (/kn, /en);
 * every other page is served at /<locale>/<slug>.
 */
const pagesGuard = publishGuard('pages')

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    ...previewAdmin('pages'),
    group: 'Website',
    // Super Admin, and Panchayat Staff given "Website pages" (access/permissions.ts).
    hidden: hiddenUnlessModule('pages'),
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
  },
  versions: { drafts: true, maxPerDoc: 30 },
  // The public sees published pages. Staff with "Website pages": View sees drafts and history,
  // Create/Edit save drafts, only Publish puts a change live (publishGuard). Deleting a page stays
  // with the Super Admin (pages have no Trash for staff to use).
  access: moduleAccess('pages'),
  hooks: {
    ...revalidateHooks,
    beforeOperation: [pagesGuard.beforeOperation],
    beforeChange: [pagesGuard.beforeChange],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    // Addresses used by the account pages (sign in, register…) cannot be taken by a page.
    reservedSlug(slugField('title'), ACCOUNT_PAGE_SLUGS),
    {
      name: 'layout',
      type: 'blocks',
      blocks: pageBlocks,
      admin: { initCollapsed: true },
    },
    seoFields,
  ],
}
