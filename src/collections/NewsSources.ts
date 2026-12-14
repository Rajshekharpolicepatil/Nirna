import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { auditSourceChange } from '@/hooks/auditNews'

import { articleLanguages, contentPermissions, newsCategories, newsLocations } from './news/options'

/**
 * Approved external sources (configuration only — articles always go into News). Super Admin
 * only. API keys are NEVER stored here: providers read them from server environment variables
 * (e.g. GNEWS_API_KEY), so they cannot leak to the browser or the database.
 */
export const NewsSources: CollectionConfig = {
  slug: 'news-sources',
  labels: { singular: 'News source', plural: 'News sources' },
  admin: {
    group: 'News',
    // December 2026: outside news is no longer fetched (Village Updates instead). Kept, not shown.
    hidden: true,
    useAsTitle: 'name',
    defaultColumns: ['name', 'provider', 'enabled', 'autoPublish', 'lastSuccessAt'],
    components: {
      // Payload's slot above the list: "Sync now" (Super Admin).
      beforeListTable: ['/components/admin/news/SyncNowButton#SyncNowButton'],
    },
    description:
      'Approved APIs and RSS feeds. Articles they bring in are saved to News; uncertain ones wait in Pending review.',
  },
  hooks: { afterChange: [auditSourceChange] },
  access: {
    read: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    {
      type: 'row',
      fields: [
        {
          name: 'provider',
          type: 'select',
          required: true,
          options: [
            { label: 'GNews API', value: 'gnews' },
            { label: 'RSS feed', value: 'rss' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: false,
          label: 'Enabled',
          admin: { width: '33%' },
        },
        {
          name: 'autoPublish',
          type: 'checkbox',
          defaultValue: false,
          label: 'Publish automatically when every rule passes',
          admin: {
            width: '34%',
            description: 'Off: everything from this source waits in Pending review.',
          },
        },
      ],
    },
    {
      name: 'feedUrl',
      type: 'text',
      maxLength: 500,
      admin: {
        condition: (data) => data?.provider === 'rss',
        description: 'Only feeds checked to work. Do not guess addresses.',
      },
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) => {
        if (siblingData?.provider !== 'rss') return true
        if (typeof value !== 'string' || !/^https:\/\//.test(value))
          return 'Enter the feed’s https:// address.'
        return true
      },
    },
    {
      name: 'queries',
      type: 'array',
      labels: { singular: 'Search', plural: 'Searches' },
      admin: {
        condition: (data) => data?.provider === 'gnews',
        description:
          'One API request each per sync. Keep the number small: the free GNews plan allows 100 requests a day.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'query',
              type: 'text',
              required: true,
              maxLength: 200,
              admin: { width: '60%' },
            },
            {
              name: 'coverageLocation',
              type: 'select',
              required: true,
              options: [...newsLocations],
              admin: { width: '40%', description: 'Most local area this search targets.' },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Coverage and classification',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'coverageLocations',
              type: 'select',
              hasMany: true,
              options: [...newsLocations],
              admin: { width: '50%', description: 'Areas this source may report on.' },
            },
            {
              name: 'defaultCategory',
              type: 'select',
              options: [...newsCategories],
              defaultValue: 'other',
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'sourceLanguage',
          type: 'select',
          options: [...articleLanguages],
          admin: { description: 'Language the source publishes in.' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Permissions and attribution',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'trustLevel',
              type: 'select',
              required: true,
              defaultValue: 'standard',
              options: [
                { label: 'Official (government)', value: 'official' },
                { label: 'Trusted publisher', value: 'trusted' },
                { label: 'Standard', value: 'standard' },
              ],
              admin: { width: '50%' },
            },
            {
              name: 'contentUsage',
              type: 'select',
              required: true,
              defaultValue: 'unknown',
              options: [...contentPermissions],
              admin: {
                width: '50%',
                description: 'What this source’s terms allow us to show. Unknown = always review.',
              },
            },
          ],
        },
        {
          name: 'allowImages',
          type: 'checkbox',
          defaultValue: false,
          label: 'The source’s terms explicitly allow showing its images',
        },
        {
          name: 'attributionText',
          type: 'text',
          maxLength: 300,
          admin: { description: 'Credit line the source requires, e.g. “Source: PIB”.' },
        },
        {
          name: 'termsUrl',
          type: 'text',
          maxLength: 500,
          admin: { description: 'Where the terms were checked.' },
        },
        { name: 'notes', type: 'textarea' },
      ],
    },
    {
      type: 'collapsible',
      label: 'Last sync',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'lastSyncAt', type: 'date', admin: { readOnly: true } },
        { name: 'lastSuccessAt', type: 'date', admin: { readOnly: true } },
        { name: 'lastError', type: 'textarea', admin: { readOnly: true } },
      ],
    },
  ],
}
