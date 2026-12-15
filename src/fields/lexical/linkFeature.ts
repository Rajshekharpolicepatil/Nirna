import { LinkFeature, type LinkFields } from '@payloadcms/richtext-lexical'
import type { TextFieldSingleValidation } from 'payload'

import { LINKABLE_COLLECTIONS } from '@/utilities/routes'

/**
 * The one link setup every rich-text editor uses. Internal links can point at any collection with
 * a public page (utilities/routes.ts); the web address is asked for, and required, only for
 * external links.
 */
export const linkFeature = () =>
  LinkFeature({
    enabledCollections: [...LINKABLE_COLLECTIONS],
    fields: ({ defaultFields }) => [
      ...defaultFields.filter((field) => !('name' in field && field.name === 'url')),
      {
        name: 'url',
        type: 'text',
        admin: {
          condition: (_data, siblingData) => siblingData?.linkType !== 'internal',
        },
        label: ({ t }) => t('fields:enterURL'),
        required: true,
        validate: ((value, options) => {
          if ((options?.siblingData as LinkFields)?.linkType === 'internal') return true
          return value ? true : 'URL is required'
        }) as TextFieldSingleValidation,
      },
    ],
  })
