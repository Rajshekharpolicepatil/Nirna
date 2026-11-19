import type { Field, GlobalConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { anyone, superAdminOnly } from '@/access'
import { link } from '@/fields/link'
import { revalidateGlobalAfterChange } from '@/hooks/revalidateSite'

const label = (name: string, title: string, description?: string): Field => ({
  name,
  label: title,
  type: 'text',
  localized: true,
  maxLength: 60,
  admin: { width: '50%', ...(description && { description }) },
})

/** Main navigation (requirements §5.1). Keep it to the main sections. */
export const Header: GlobalConfig = {
  slug: 'header',
  admin: { group: 'Website', hidden: hiddenUnlessSuperAdmin },
  access: { read: anyone, update: superAdminOnly },
  hooks: { afterChange: [revalidateGlobalAfterChange] },
  fields: [
    {
      name: 'navItems',
      type: 'array',
      label: 'Menu items',
      maxRows: 8,
      admin: {
        initCollapsed: true,
        description:
          'Custom URLs are site paths without the language, e.g. /about — /kn or /en is added automatically.',
      },
      fields: [
        link({ appearances: false }),
        {
          name: 'children',
          type: 'array',
          label: 'Submenu',
          maxRows: 8,
          admin: {
            initCollapsed: true,
            description: 'Optional dropdown items under this menu item (e.g. Places ▾).',
          },
          fields: [link({ appearances: false })],
        },
      ],
    },
    {
      name: 'account',
      type: 'group',
      label: 'Resident sign-in button',
      admin: {
        description:
          'The button at the right of the menu: "Sign in" for visitors, "My account" for signed-in residents (with the number of unread notices). The phone menu also shows "Create account".',
      },
      fields: [
        { name: 'show', type: 'checkbox', label: 'Show the button', defaultValue: true },
        { type: 'row', fields: [label('signIn', 'Sign in'), label('register', 'Create account (phone menu)')] },
        {
          type: 'row',
          fields: [
            label('myAccount', 'My account'),
            label('unread', 'Unread notices (read aloud)', '{count} = number of unread notices, e.g. "{count} unread notices".'),
          ],
        },
      ],
    },
  ],
}
