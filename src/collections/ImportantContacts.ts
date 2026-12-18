import type { CollectionConfig } from 'payload'
import { hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'

import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { CONTACT_CATEGORIES } from '@/lib/contacts/categories'
import { isMobile, normalizePhone } from '@/lib/contacts/phone'
import { withContentWorkflow } from '@/lib/content/workflow'

const contactsGuard = publishGuard('important-contacts')
const contactsAudit = auditRecord('important-contacts', 'important-contacts', 'role')

type NumberRow = { number?: string | null; whatsapp?: boolean | null }

/**
 * Important phone numbers (/contacts): ambulance, police, PDO, ASHA worker, lineman… Each entry
 * can have several numbers. Only published entries are public, and an entry can be published only
 * once staff have ticked "Number checked", so an unchecked number never goes live.
 */
export const ImportantContacts: CollectionConfig = withContentWorkflow({
  slug: 'important-contacts',
  labels: { singular: 'Important phone number', plural: 'Important phone numbers' },
  admin: {
    group: 'Village',
    hidden: hiddenUnlessModule('important-contacts'),
    useAsTitle: 'role',
    defaultColumns: ['role', 'category', 'numberChecked', 'order', '_status'],
    description:
      'Phone numbers on the public "Important phone numbers" page. Villagers tap to call. A number shows only when it is published, and it can be published only after "Number checked" is ticked.',
  },
  defaultSort: 'order',
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, contactsAudit.afterChange],
    afterDelete: [...revalidateHooks.afterDelete, contactsAudit.afterDelete],
    beforeOperation: [contactsGuard.beforeOperation],
    beforeChange: [
      contactsGuard.beforeChange,
      // Store every number in one form (+91…, or a helpline code) and date the check.
      ({ data, originalDoc }) => {
        const rows = (data.numbers ?? []) as NumberRow[]
        for (const row of rows) row.number = normalizePhone(row.number) ?? row.number
        const newlyChecked = data.numberChecked && !originalDoc?.numberChecked
        if (data.numberChecked && (newlyChecked || !data.lastChecked))
          data.lastChecked = new Date().toISOString()
        return data
      },
    ],
  },
  // Super Admin; others only through a role or Extra permissions (Important phone numbers).
  access: moduleAccess('important-contacts'),
  fields: [
    {
      name: 'role',
      label: 'Service or role',
      type: 'text',
      required: true,
      localized: true,
      maxLength: 80,
      admin: {
        description:
          'What villagers look for, e.g. "Ambulance", "ASHA worker", "Electricity lineman".',
      },
    },
    {
      name: 'personName',
      label: "Person's name (optional)",
      type: 'text',
      localized: true,
      maxLength: 80,
      admin: {
        description: 'Add a name only if the person agrees. Leave empty to show the role only.',
      },
    },
    {
      name: 'about',
      label: 'What to call about (optional)',
      type: 'text',
      localized: true,
      maxLength: 120,
      admin: { description: 'One short line, e.g. "Power cuts, broken wires".' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'area',
          label: 'Area or ward (optional)',
          type: 'text',
          localized: true,
          maxLength: 60,
          admin: { width: '50%', placeholder: 'Ward 1–3' },
        },
        {
          name: 'hours',
          label: 'When to call (optional)',
          type: 'text',
          localized: true,
          maxLength: 60,
          admin: { width: '50%', placeholder: '24 hours' },
        },
      ],
    },
    {
      name: 'numbers',
      // Table name "…_numbers" is what Payload uses for its own number lists; a different one
      // keeps the two apart (reading a contact failed without it).
      dbName: 'important_contacts_phones',
      label: 'Phone numbers',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 5,
      labels: { singular: 'Number', plural: 'Numbers' },
      admin: {
        description: 'Each number gets its own call button. Drag to change the order.',
        initCollapsed: false,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'number',
              type: 'text',
              required: true,
              admin: { width: '40%', placeholder: '98765 43210' },
              validate: (value: string | null | undefined) =>
                normalizePhone(value)
                  ? true
                  : 'Enter a 10-digit mobile, a landline with its STD code, or a helpline code (e.g. 108).',
            },
            {
              name: 'label',
              type: 'text',
              localized: true,
              maxLength: 30,
              admin: {
                width: '35%',
                placeholder: 'Office / Mobile / Night',
                description: 'Optional.',
              },
            },
            {
              name: 'whatsapp',
              label: 'Also on WhatsApp',
              type: 'checkbox',
              defaultValue: false,
              admin: { width: '25%', style: { alignSelf: 'center' } },
              validate: (
                value: boolean | null | undefined,
                { siblingData }: { siblingData: NumberRow },
              ) =>
                !value || isMobile(normalizePhone(siblingData?.number))
                  ? true
                  : 'WhatsApp works only with a mobile number.',
            },
          ],
        },
      ],
    },
    {
      name: 'category',
      label: 'Group',
      type: 'select',
      required: true,
      defaultValue: 'other',
      options: [...CONTACT_CATEGORIES],
      admin: {
        position: 'sidebar',
        description: '"Emergency" numbers show as red cards at the top.',
      },
    },
    {
      name: 'numberChecked',
      label: 'Number checked by staff',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Call or confirm the number first. Needed before publishing.',
      },
      validate: (value: boolean | null | undefined, { data }: { data: { _status?: string } }) =>
        data?._status === 'published' && !value
          ? 'Tick "Number checked" before publishing this number.'
          : true,
    },
    {
      name: 'lastChecked',
      label: 'Last checked on',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
        description:
          'Filled in when "Number checked" is ticked. Shown on the page as "Numbers checked on…".',
      },
    },
    {
      name: 'order',
      label: 'Order in its group',
      type: 'number',
      defaultValue: 10,
      min: 0,
      max: 999,
      admin: { position: 'sidebar', description: 'Smaller numbers come first.' },
    },
  ],
})
