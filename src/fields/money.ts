import { APIError, type Field, type FieldAccess } from 'payload'

import { toPaise, toRupees } from '@/lib/development/projects'

/**
 * An amount of money (decision D2): stored as whole paise (`<name>Paise`, exact, no rounding
 * drift when added up), typed and shown in the admin as rupees (`<name>`, not stored).
 * Both read the same way; the public sees them only where the field's access allows.
 */
export function moneyFields(
  name: string,
  label: string,
  { description, read, width }: { description?: string; read?: FieldAccess; width?: string } = {},
): Field[] {
  const paise = `${name}Paise`
  return [
    {
      name: paise,
      type: 'number',
      min: 0,
      access: read ? { read } : undefined,
      admin: { hidden: true },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (!(name in siblingData)) return value
            const rupees = siblingData[name]
            if (rupees === null || rupees === undefined || rupees === '') return null
            const amount = Number(rupees)
            // Checked here: Payload does not validate fields that are not stored (the rupee field).
            if (!Number.isFinite(amount) || amount < 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
              throw new APIError(`${label}: enter a positive amount with at most 2 decimals.`, 400, undefined, true)
            }
            return toPaise(amount)
          },
        ],
      },
    },
    {
      name,
      label,
      type: 'number',
      virtual: true,
      min: 0,
      access: read ? { read } : undefined,
      admin: { step: 0.01, width, description: description ?? 'In rupees (₹), up to 2 decimals.' },
      validate: (value: number | null | undefined) =>
        value === null || value === undefined || Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
          ? true
          : 'Use at most 2 decimals (paise).',
      hooks: {
        afterRead: [
          ({ siblingData }) => {
            const stored = siblingData?.[paise]
            return stored === null || stored === undefined ? null : toRupees(Number(stored))
          },
        ],
      },
    },
  ]
}
