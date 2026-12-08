import type { Field, FieldAccess, PayloadRequest } from 'payload'

import { startsLikeFormula } from '@/utilities/accountForms'

type FieldAccessRules = { create?: FieldAccess; read?: FieldAccess; update?: FieldAccess }

const blank = (value: unknown) => typeof value !== 'string' || !value.trim()

type Ctx = { data?: { accountStatus?: unknown }; operation?: string; previousValue?: unknown; req?: Partial<PayloadRequest> }

/**
 * Required for every new record entered in the admin or through the API. Records made before the
 * field existed stay valid with it empty (sign-in, invitations and password changes keep working)
 * until someone fills it in; once filled, it cannot be emptied — except when an approved deletion
 * erases a resident's personal details (status Deleted). Server code (the seed, the
 * website's own sign-up action, which checks the field itself) is not held to this rule.
 */
export function isMissingRequired(value: unknown, { data, operation, previousValue, req }: Ctx): boolean {
  if (!blank(value)) return false
  if (data?.accountStatus === 'deleted') return false
  if (!blank(previousValue)) return true
  return operation === 'create' && req?.payloadAPI !== 'local'
}

const REQUIRED = 'This field is required.'

/** No spreadsheet formulas (= + - @); names typed before stay editable. */
const formulaProblem = (value: unknown) =>
  typeof value === 'string' && startsLikeFormula(value) ? 'The name cannot start with = + - or @.' : true

/** First name: always required (every account has had a name from the start). */
export const validateFirstName = (value: unknown): string | true => (blank(value) ? REQUIRED : formulaProblem(value))

export const validateLastName = (value: unknown, ctx: Ctx): string | true =>
  isMissingRequired(value, ctx) ? REQUIRED : formulaProblem(value)

/**
 * `required: true` shows Payload's usual required mark. The always-true `condition` keeps the
 * database column nullable (Payload adds NOT NULL only to required fields without a condition),
 * so existing records without the value need no backfill.
 */
export const shown = () => true

/** First name (the existing `name` column, which held the full name) and Last name, side by side. */
/** `access`, when given, applies to both names (e.g. read-only for an account's password delegates). */
export const nameFields = ({ first, last, access }: { first: string; last: string; access?: FieldAccessRules }): Field => ({
  type: 'row',
  fields: [
    {
      name: 'name',
      label: first,
      type: 'text',
      required: true,
      maxLength: 120,
      validate: validateFirstName as never,
      ...(access ? { access } : {}),
      admin: { width: '50%' },
    },
    {
      name: 'lastName',
      label: last,
      type: 'text',
      required: true,
      maxLength: 120,
      validate: validateLastName as never,
      ...(access ? { access } : {}),
      admin: { width: '50%', condition: shown },
    },
  ],
})
