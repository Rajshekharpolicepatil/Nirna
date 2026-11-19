import type { CollectionConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { publishedOrSuperAdmin, superAdminOnly } from '@/access'
import { pageBlocks } from '@/blocks'
import { reservedSlug, seoFields, slugField } from '@/fields'
import { ACCOUNT_PAGE_SLUGS } from '@/auth/paths'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { previewAdmin } from '@/utilities/generatePreviewPath'

/**
 * Website pages built from blocks. The page with slug "home" is the homepage (/kn, /en);
 * every other page is served at /<locale>/<slug>.
 */
export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    ...previewAdmin('pages'),
    group: 'Website',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
  },
  versions: { drafts: true, maxPerDoc: 30 },
  access: {
    read: publishedOrSuperAdmin,
    // Draft history: Super Admin only (Payload's default would allow any signed-in account).
    readVersions: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  hooks: revalidateHooks,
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
