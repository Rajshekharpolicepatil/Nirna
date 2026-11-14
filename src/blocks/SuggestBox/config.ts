import type { Block, Field } from 'payload'

import { submissionSections } from '@/collections/ContentSubmissions'

const text = (name: string, width = '50%', description?: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, ...(description && { description }) },
})

/**
 * "Suggest a Temple / Institution": a strip with a button that opens a short form. Entries go to
 * the PRIVATE Suggestions collection for the Super Admin; nothing is published automatically.
 */
export const SuggestBoxBlock: Block = {
  slug: 'suggestBox',
  interfaceName: 'SuggestBoxBlock',
  labels: { singular: 'Suggest box (form)', plural: 'Suggest boxes' },
  fields: [
    {
      type: 'row',
      fields: [
        text('heading'),
        {
          name: 'section',
          type: 'select',
          required: true,
          defaultValue: 'other',
          options: [...submissionSections],
          admin: { width: '50%', description: 'Which section suggestions are filed under.' },
        },
      ],
    },
    { name: 'text', type: 'textarea', localized: true },
    { type: 'row', fields: [text('openLabel', '50%', 'Button, e.g. "Suggest a Temple".'), text('closeLabel')] },
    {
      type: 'collapsible',
      label: 'Form labels and messages',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'form',
          type: 'group',
          label: false,
          fields: [
            {
              type: 'row',
              fields: [
                text('kindLabel', '33%'),
                text('kindNewLabel', '33%'),
                text('kindCorrectionLabel', '34%'),
              ],
            },
            { type: 'row', fields: [text('placeNameLabel'), text('locationLabel')] },
            { type: 'row', fields: [text('detailsLabel'), text('detailsHelp')] },
            {
              type: 'row',
              fields: [text('submitterNameLabel'), text('contactLabel', '50%', 'Phone or email.')],
            },
            { type: 'row', fields: [text('optionalLabel', '33%', 'e.g. "(optional)".'), text('submitLabel', '33%'), text('sendingLabel', '34%')] },
            {
              name: 'privacyNote',
              type: 'textarea',
              localized: true,
              admin: { description: 'Shown above the button: how the details are used.' },
            },
            { type: 'row', fields: [text('successText'), text('invalidText')] },
            { type: 'row', fields: [text('rateLimitText'), text('errorText')] },
          ],
        },
      ],
    },
  ],
}
