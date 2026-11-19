import type { Block, Field } from 'payload'

const text = (name: string, label: string, width = '50%', description?: string): Field => ({
  name,
  label,
  type: 'text',
  localized: true,
  maxLength: 120,
  admin: { width, ...(description && { description }) },
})

/** Icons a service card can show (all from the site's own icon set). */
export const RESIDENT_SERVICE_ICONS = [
  { label: 'Bell (notices)', value: 'bell' },
  { label: 'Warning sign (complaints)', value: 'alert' },
  { label: 'Speech bubble (feedback)', value: 'chat' },
  { label: 'Light bulb (ideas)', value: 'idea' },
  { label: 'Calendar (meetings)', value: 'calendar' },
  { label: 'Megaphone (announcements)', value: 'megaphone' },
] as const

/**
 * "Resident services": tells visitors what a free resident account gives and links to Create
 * account / Sign in. Signed-in residents see one button to their account instead.
 */
export const ResidentServicesBlock: Block = {
  slug: 'residentServices',
  interfaceName: 'ResidentServicesBlock',
  labels: { singular: 'Resident services (create account / sign in)', plural: 'Resident services' },
  fields: [
    { name: 'heading', type: 'text', localized: true, maxLength: 120 },
    { name: 'text', type: 'textarea', localized: true, maxLength: 500 },
    {
      name: 'items',
      type: 'array',
      label: 'What an account gives',
      maxRows: 4,
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'icon',
              type: 'select',
              required: true,
              defaultValue: 'bell',
              options: [...RESIDENT_SERVICE_ICONS],
              admin: { width: '34%' },
            },
            text('title', 'Title', '66%'),
          ],
        },
        { name: 'description', type: 'text', localized: true, maxLength: 160 },
        {
          name: 'comingSoon',
          type: 'checkbox',
          label: 'Not open yet (shows the "Coming soon" label)',
        },
      ],
    },
    {
      type: 'row',
      fields: [
        text('registerLabel', 'Create account button'),
        text('signInLabel', 'Sign in button'),
      ],
    },
    {
      type: 'row',
      fields: [
        text('accountLabel', 'Button for signed-in residents', '50%', 'e.g. "Open my account".'),
        text('comingSoonLabel', '"Coming soon" label'),
      ],
    },
  ],
}
