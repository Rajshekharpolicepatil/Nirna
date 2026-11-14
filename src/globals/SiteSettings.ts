import type { GlobalConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { anyone, superAdminOnly } from '@/access'
import { revalidateGlobalAfterChange } from '@/hooks/revalidateSite'

/** Site-wide identity: name, description (SEO default) and logo. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site Settings',
  admin: { group: 'Website', hidden: hiddenUnlessSuperAdmin },
  access: { read: anyone, update: superAdminOnly },
  hooks: { afterChange: [revalidateGlobalAfterChange] },
  fields: [
    { name: 'siteName', type: 'text', required: true, localized: true },
    {
      name: 'siteDescription',
      type: 'textarea',
      localized: true,
      maxLength: 170,
      admin: { description: 'Default search-engine description for pages without their own.' },
    },
    {
      type: 'collapsible',
      label: 'Logo',
      fields: [
        {
          name: 'logo',
          type: 'upload',
          relationTo: 'media',
          admin: {
            description:
              'Official logo image. While empty, a temporary emblem is shown with the text below.',
          },
        },
        {
          type: 'row',
          fields: [
            { name: 'logoTitle', type: 'text', admin: { width: '50%' } },
            { name: 'logoSubtitle', type: 'text', localized: true, admin: { width: '50%' } },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Search engines and sharing',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'ogImageDefault',
          type: 'upload',
          relationTo: 'media',
          label: 'Default share image',
          admin: {
            description:
              'Shown when a page without its own photo is shared on WhatsApp or Facebook. Best at 1200×630.',
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'googleSiteVerification',
              type: 'text',
              admin: {
                width: '50%',
                description: 'Google Search Console: the content="…" value of the HTML tag.',
              },
            },
            {
              name: 'bingSiteVerification',
              type: 'text',
              admin: {
                width: '50%',
                description: 'Bing Webmaster Tools: the content="…" value of the HTML tag.',
              },
            },
          ],
        },
        {
          name: 'hideFromSearchEngines',
          type: 'checkbox',
          label: 'Hide the whole site from search engines',
          admin: {
            description:
              'For a site that isn’t ready yet: every page gets noindex, robots.txt blocks crawlers and the sitemap is empty.',
          },
        },
      ],
    },
  ],
}
