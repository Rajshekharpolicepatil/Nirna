import crypto from 'node:crypto'

import { type CollectionBeforeOperationHook, type Field, ValidationError } from 'payload'

import { isInvitationCreate } from '@/auth/invitations'
import { checkPassword, PASSWORD_MAX, PASSWORD_MIN } from '@/utilities/accountForms'

/**
 * One password rule for every account, however the password is set: at least 8 characters, not a
 * common or simple password, not containing the person's name or email address (the website's rule,
 * utilities/accountForms.ts). It applies to Super Admin, Panchayat Staff and News Reporters as well as
 * residents, and to every path: the admin forms, invitation and reset links, the REST API, GraphQL and
 * the Local API. Payload's own check only asks for 3 characters.
 *
 * Changing YOUR OWN admin password also needs your current password. A Super Admin setting another
 * person's password does not (they never learn the old one). Passwords are never logged or returned.
 */

/** Set by the website's own forms, which have already checked the current password. */
export const ACCOUNT_FORM_VERIFIED = 'accountFormVerified'

export const PASSWORD_RULE_MESSAGES = {
  passwordTooShort: `Use between ${PASSWORD_MIN} and ${PASSWORD_MAX} characters.`,
  passwordCommon: 'This password is too easy to guess or contains your name or email address. Choose another.',
  required: 'Enter a password.',
} as const

export const CURRENT_PASSWORD_MESSAGE = 'Enter your current password to change it.'
export const BULK_PASSWORD_MESSAGE = 'Change passwords one account at a time.'

/** Payload's stored-hash formats (payload/dist/auth/strategies/local/generatePasswordSaltHash.js). */
const HASH_FORMATS: { prefix: string; iterations: number; keyLength: number }[] = [
  { prefix: 'pbkdf2-sha256-v1:', iterations: 600_000, keyLength: 32 },
  { prefix: 'pbkdf2-sha256-100k-v1:', iterations: 100_000, keyLength: 32 },
]
const LEGACY_FORMAT = { iterations: 25_000, keyLength: 512 }

/**
 * Does `password` match the account's stored hash? The same check Payload makes at sign-in, but
 * without signing in (no new session, no sign-in record). An unknown format never matches, so a
 * future change in Payload fails safe: the change is refused rather than allowed.
 */
export async function matchesStoredPassword(doc: { hash?: unknown; salt?: unknown }, password: string): Promise<boolean> {
  if (typeof doc.hash !== 'string' || typeof doc.salt !== 'string' || !password) return false
  const format = HASH_FORMATS.find((f) => (doc.hash as string).startsWith(f.prefix))
  const storedHex = format ? doc.hash.slice(format.prefix.length) : doc.hash
  const { iterations, keyLength } = format ?? LEGACY_FORMAT
  const stored = Buffer.from(storedHex, 'hex')
  const computed = await new Promise<Buffer>((resolve, reject) =>
    crypto.pbkdf2(password, doc.salt as string, iterations, keyLength, 'sha256', (err, key) => (err ? reject(err) : resolve(key))),
  )
  return stored.length === computed.length && crypto.timingSafeEqual(stored, computed)
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined)

function assertPasswordRule(collection: string, password: string, identity: { name?: string; email?: string }) {
  const problem = checkPassword(password, identity)
  if (!problem) return
  const message = PASSWORD_RULE_MESSAGES[problem as keyof typeof PASSWORD_RULE_MESSAGES] ?? PASSWORD_RULE_MESSAGES.passwordCommon
  throw new ValidationError({ collection, errors: [{ path: 'password', message }] })
}

type StoredAccount = { id: number | string; name?: string; email?: string; hash?: string; salt?: string }

export const enforcePasswordPolicy: CollectionBeforeOperationHook = async ({ args, collection, operation, req }) => {
  const data = (args as { data?: Record<string, unknown> }).data
  const password = text(data?.password)
  if (!data || !password) return args
  const slug = collection.slug

  if (operation === 'create') {
    // An invited admin account's typed password is a throwaway: it is replaced by a random secret
    // before saving, and the person's real password is checked when they set it (resetPassword below).
    // Everything else — residents, the first account, server scripts — gets the rule here.
    if (slug === 'users' && (await isInvitationCreate(req, data))) return args
    assertPasswordRule(slug, password, { name: text(data.name), email: text(data.email) })
    return args
  }

  if (operation === 'resetPassword') {
    const token = text(data.token)
    const owner = token
      ? await req.payload.db.findOne<StoredAccount>({ collection: slug, where: { resetPasswordToken: { equals: token } }, req })
      : null
    assertPasswordRule(slug, password, { name: owner?.name, email: owner?.email })
    return args
  }

  if (operation === 'update') {
    const id = (args as { id?: number | string }).id
    if (id === undefined || id === null) {
      throw new ValidationError({ collection: slug, errors: [{ path: 'password', message: BULK_PASSWORD_MESSAGE }] })
    }
    const account = await req.payload.db.findOne<StoredAccount>({ collection: slug, where: { id: { equals: id } }, req })
    assertPasswordRule(slug, password, {
      name: text(data.name) ?? account?.name,
      email: text(data.email) ?? account?.email,
    })
    // Admin accounts changing their own password: prove it's you. (Residents can't change a password
    // through the API at all — Residents.ts refuses it — and the website's form checks the current
    // password itself before it sets ACCOUNT_FORM_VERIFIED.)
    const ownAdminAccount = slug === 'users' && req.user?.collection === 'users' && String(req.user.id) === String(id)
    if (ownAdminAccount && !req.context?.[ACCOUNT_FORM_VERIFIED]) {
      const current = text(data.currentPassword)
      if (!account || !current || !(await matchesStoredPassword(account, current))) {
        throw new ValidationError({ collection: slug, errors: [{ path: 'currentPassword', message: CURRENT_PASSWORD_MESSAGE }] })
      }
    }
  }
  return args
}

/**
 * "Current password" on your own account in the admin. Virtual (never stored, never returned); checked
 * by `enforcePasswordPolicy` only when a new password is being set.
 */
export const currentPasswordField: Field = {
  name: 'currentPassword',
  label: 'Current password',
  type: 'text',
  virtual: true,
  // Never stored (virtual) and never returned: every read gives null. (A read rule would also hide
  // the field from the admin form, where it is needed.)
  hooks: { afterRead: [() => null] },
  admin: {
    description: 'Needed only when you change your own password.',
    condition: (data, _sibling, { user }) => Boolean(user && data?.id && String(user.id) === String(data.id)),
    components: { Field: '/components/admin/users/CurrentPasswordField#CurrentPasswordField' },
  },
}
