import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  handleDuplicateRegistration,
  handlePasswordResetRequest,
  RESET_LINKS_PER_ACCOUNT_PER_HOUR,
  RESET_REQUESTS_PER_NETWORK_PER_HOUR,
  tooManyResetRequests,
  unknownAddressKey,
} from '@/auth/accountRequests'
import { ipHashOf } from '@/hooks/auditTrail'
import { writeAudit } from '@/lib/audit'
import type { Resident } from '@/payload-types'
import config from '@/payload.config'

/**
 * "Forgot password" and repeat registrations: the page says the same for every address; the EMAIL
 * tells the mailbox owner what applies, within limits (LOCAL database; emails are captured).
 */
let payload: Payload
const run = `ar${Date.now().toString(36)}`
const ids: number[] = []
let sent: { to: string; subject: string; html: string }[] = []
/** A made-up network address per run, so limits from earlier runs never interfere. */
const octet = () => Math.floor(Math.random() * 250) + 1
const network = () => new Headers({ 'x-real-ip': `10.${octet()}.${octet()}.${octet()}` })

async function resident(data: Partial<Resident>) {
  const r = await payload.create({
    collection: 'residents',
    data: { password: `pw-${run}!Aa1`, name: 'Request Test', accountStatus: 'active', _verified: true, ...data } as never,
    // Only the emails under test are counted (not the usual "confirm your email" on creation).
    disableVerificationEmail: true,
  })
  ids.push(r.id)
  return r
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  // Our notices go through payload.sendEmail; Payload's own reset email straight to the adapter.
  const capture = async (message: unknown) => {
    sent.push(message as never)
    return undefined as never
  }
  vi.spyOn(payload, 'sendEmail').mockImplementation(capture)
  vi.spyOn(payload.email, 'sendEmail').mockImplementation(capture)
})
beforeEach(() => {
  sent = []
})
afterAll(async () => {
  vi.restoreAllMocks()
  for (const id of ids) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Forgot password: the email says what applies', () => {
  it('an address with an account gets the reset link', async () => {
    const r = await resident({ email: `ar-has-${run}@test.local` })
    const headers = network()
    expect(await handlePasswordResetRequest(payload, { email: r.email, language: 'en', headers })).toBe('link')
    expect(sent.map((m) => m.to)).toEqual([r.email])
    const logged = await payload.find({
      collection: 'audit-log',
      where: { and: [{ action: { equals: 'auth.password_reset_requested' } }, { recordTitle: { equals: r.email } }] },
      sort: '-createdAt',
      limit: 1,
    })
    expect(logged.docs[0]?.ipHash).toBe(ipHashOf(headers))
  })

  it('an address WITHOUT an account gets a note saying so — once an hour; the address itself is not stored', async () => {
    const email = `ar-none-${run}@test.local`
    expect(await handlePasswordResetRequest(payload, { email, language: 'kn', headers: network() })).toBe('no-account')
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: email })
    expect(sent[0]!.subject).toMatch(/ಖಾತೆ/) // Kannada wording from Account Texts
    expect(sent[0]!.html).toContain('/kn/register')
    expect(await handlePasswordResetRequest(payload, { email, language: 'kn', headers: network() })).toBe('limited')
    expect(sent).toHaveLength(1)
    const stored = await payload.count({ collection: 'audit-log', where: { recordTitle: { contains: `ar-none-${run}` } } })
    expect(stored.totalDocs).toBe(0)
    const keyed = await payload.count({ collection: 'audit-log', where: { recordTitle: { equals: unknownAddressKey(email) } } })
    expect(keyed.totalDocs).toBe(1)
  })

  it(`at most ${RESET_LINKS_PER_ACCOUNT_PER_HOUR} reset links per account per hour (and Payload ignores repeats within 15 seconds)`, async () => {
    const r = await resident({ email: `ar-many-${run}@test.local` })
    expect(await handlePasswordResetRequest(payload, { email: r.email, language: 'en', headers: network() })).toBe('link')
    expect(await handlePasswordResetRequest(payload, { email: r.email, language: 'en', headers: network() })).toBe('limited')
    expect(sent).toHaveLength(1)
    // Earlier requests within the hour (as recorded in the Audit Log) count too.
    const other = await resident({ email: `ar-hour-${run}@test.local` })
    for (let i = 0; i < RESET_LINKS_PER_ACCOUNT_PER_HOUR; i++) {
      await writeAudit(payload, undefined, {
        action: 'auth.password_reset_requested',
        module: 'auth',
        targetCollection: 'residents',
        recordTitle: other.email,
      })
    }
    expect(await handlePasswordResetRequest(payload, { email: other.email, language: 'en', headers: network() })).toBe('limited')
    expect(sent).toHaveLength(1)
  })

  it(`one network address may ask ${RESET_REQUESTS_PER_NETWORK_PER_HOUR} times per hour`, async () => {
    const headers = network()
    const hash = ipHashOf(headers)
    for (let i = 0; i < RESET_REQUESTS_PER_NETWORK_PER_HOUR; i++) {
      expect(await tooManyResetRequests(payload, hash)).toBe(false)
      await handlePasswordResetRequest(payload, { email: `ar-net-${i}-${run}@test.local`, language: 'en', headers })
    }
    expect(await tooManyResetRequests(payload, hash)).toBe(true)
  })
})

describe('Registering again with an existing address', () => {
  it('a confirmed account gets "you already have an account" in its own language', async () => {
    const r = await resident({ email: `ar-dup-${run}@test.local`, preferredLanguage: 'en' } as never)
    expect(await handleDuplicateRegistration(payload, { email: r.email, language: 'kn' })).toBe('notice')
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: r.email, subject: 'You already have an account' })
    expect(sent[0]!.html).toContain('/en/login')
  })

  it('an account not confirmed yet gets a fresh confirmation link; then the hourly limit applies', async () => {
    const r = await resident({ email: `ar-unv-${run}@test.local`, accountStatus: 'pending-verification', _verified: false } as never)
    sent = []
    expect(await handleDuplicateRegistration(payload, { email: r.email, language: 'en' })).toBe('verification')
    expect(await handleDuplicateRegistration(payload, { email: r.email, language: 'en' })).toBe('verification')
    expect(await handleDuplicateRegistration(payload, { email: r.email, language: 'en' })).toBe('limited')
    expect(sent.filter((m) => m.to === r.email)).toHaveLength(2)
  })
})
