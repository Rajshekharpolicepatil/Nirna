import type { GlobalConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { anyone, superAdminOnly } from '@/access'
import { link } from '@/fields/link'
import { revalidateGlobalAfterChange } from '@/hooks/revalidateSite'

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
  ],
}
