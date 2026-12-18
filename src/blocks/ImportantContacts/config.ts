import type { Block, Field } from 'payload'

import { CONTACT_CATEGORIES, categoryKey } from '@/lib/contacts/categories'

const text = (name: string, width = '33%', description?: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, ...(description ? { description } : {}) },
})

const onPage = (_: unknown, sibling: { variant?: string }) => sibling?.variant !== 'home'
const onHome = (_: unknown, sibling: { variant?: string }) => sibling?.variant === 'home'

/**
 * Important phone numbers (from the Important phone numbers collection; nothing is invented).
 * "Full list" goes on the Contacts page; "Home page box" is the short "Need help?" box with the
 * emergency number and a button to the full list.
 */
export const ImportantContactsBlock: Block = {
  slug: 'importantContacts',
  interfaceName: 'ImportantContactsBlock',
  labels: { singular: 'Important phone numbers', plural: 'Important phone numbers' },
  fields: [
    {
      name: 'variant',
      type: 'select',
      defaultValue: 'page',
      required: true,
      options: [
        { label: 'Full list (Contacts page)', value: 'page' },
        { label: 'Home page box', value: 'home' },
      ],
    },
    // Home page box
    {
      type: 'row',
      admin: { condition: onHome },
      fields: [
        text('heading', '50%', 'e.g. "Need help?"'),
        text('buttonLabel', '50%', 'e.g. "All important numbers"'),
      ],
    },
    {
      name: 'text',
      type: 'text',
      localized: true,
      admin: { condition: onHome, description: 'One short line under the heading.' },
    },
    // Full list
    {
      name: 'labels',
      type: 'group',
      label: 'Words on the page',
      admin: { condition: onPage },
      fields: [
        {
          type: 'row',
          fields: [
            text('searchPlaceholder', '50%', 'e.g. "Search: ASHA, lineman…"'),
            text('allLabel', '25%', 'Filter button for every group, e.g. "All"'),
            text('callLabel', '25%', 'Read aloud for the call button, e.g. "Call"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('copyLabel', '33%', 'Computers only, e.g. "Copy number"'),
            text('copiedLabel', '33%', 'e.g. "Copied"'),
            text('whatsappLabel', '34%', 'e.g. "WhatsApp"'),
          ],
        },
        {
          type: 'row',
          fields: [
            text('checkedOnLabel', '33%', 'Before the date, e.g. "Numbers checked on"'),
            text('noResultsText', '33%', 'When a search finds nothing'),
            text('emptyText', '34%', 'While no numbers are published'),
          ],
        },
      ],
    },
    {
      name: 'groups',
      type: 'group',
      label: 'Group names',
      admin: { condition: onPage, description: 'The headings and filter buttons for each group.' },
      fields: [
        {
          type: 'row',
          fields: CONTACT_CATEGORIES.slice(0, 4).map((c) =>
            text(categoryKey(c.value), '25%', c.label),
          ),
        },
        {
          type: 'row',
          fields: CONTACT_CATEGORIES.slice(4).map((c) =>
            text(categoryKey(c.value), '25%', c.label),
          ),
        },
      ],
    },
  ],
}
