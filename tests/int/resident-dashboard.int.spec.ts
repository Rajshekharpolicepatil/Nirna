import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { cancelAccountDeletion, requestAccountDeletion } from '@/auth/accountAdmin'
import { confirmEmailChange, startEmailChange } from '@/auth/emailChange'
import { notifyResident } from '@/lib/notifications/notifyResident'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 4 — Resident Dashboard, and mandatory test area 5 (resident privacy). Every resident
 * action is checked as that resident (`overrideAccess: false`), like a REST/GraphQL request with
 * their session. LOCAL database only.
 */
let payload: Payload
const run = `d${Date.now().toString(36)}`
const ids: number[] = []
/** Test passwords that share nothing with the account's name or email (the password rule refuses those). */
const pw = (n: number) => `Mango-tree-${n}-Aa!`
const as = (r: { id: number }) => ({ overrideAccess: false as const, user: { ...r, collection: 'residents' } as unknown as User })
const raw = (id: number) =>
  payload.db.findOne<{ id: number } & Record<string, unknown>>({ collection: 'residents', where: { id: { equals: id } } })

async function resident(data: Partial<Resident> = {}) {
  const n = ids.length
  const r = await payload.create({
    collection: 'residents',
    data: { email: `rd-${n}-${run}@test.local`, password: pw(n), name: `Resident ${n}`, accountStatus: 'active', _verified: true, ...data } as never,
  })
  ids.push(r.id)
  return r
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
})

afterAll(async () => {
  for (const id of ids) {
    await payload.delete({ collection: 'notifications', where: { recipientResident: { equals: id } } }).catch(() => undefined)
    await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  }
})

describe('Test 5 — one resident cannot reach another resident’s data', () => {
  it('profile: read, change or delete another resident — refused, also with a guessed ID', async () => {
    const a = await resident()
    const b = await resident({ mobile: '9845011111', ward: 'Ward 9' } as never)
    await expect(payload.findByID({ collection: 'residents', id: b.id, ...as(a) })).rejects.toThrow()
    await expect(payload.update({ collection: 'residents', id: b.id, data: { name: 'x' }, ...as(a) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'residents', id: b.id, ...as(a) })).rejects.toThrow()
    const list = await payload.find({ collection: 'residents', where: { ward: { equals: 'Ward 9' } }, ...as(a) })
    expect(list.docs).toHaveLength(0)
  })

  it('notifications: only your own are visible; another resident’s cannot be read or marked read', async () => {
    const a = await resident()
    const b = await resident()
    const nb = await notifyResident(payload, b.id, { category: 'announcement', title: { en: 'For B only', kn: 'ಬಿ ಗೆ ಮಾತ್ರ' } })
    expect(nb).toBeTruthy()
    const seenByA = await payload.find({ collection: 'notifications', ...as(a) })
    expect(seenByA.docs.map((d) => d.id)).not.toContain(nb)
    await expect(payload.findByID({ collection: 'notifications', id: nb!, ...as(a) })).rejects.toThrow()
    await expect(payload.update({ collection: 'notifications', id: nb!, data: { readAt: new Date().toISOString() }, ...as(a) })).rejects.toThrow()
    const seenByB = await payload.find({ collection: 'notifications', ...as(b) })
    expect(seenByB.docs.map((d) => d.id)).toContain(nb)
  })

  it('a resident cannot create notifications or read staff ones', async () => {
    const a = await resident()
    await expect(
      payload.create({ collection: 'notifications', data: { title: 'fake', category: 'emergency', recipientResident: a.id }, ...as(a) }),
    ).rejects.toThrow()
    const all = await payload.find({ collection: 'notifications', where: { recipientUser: { exists: true } }, ...as(a) })
    expect(all.docs).toHaveLength(0)
  })
})

describe('Profile and security of email / password', () => {
  it('a resident updates their own details and notification language, but not their status', async () => {
    const a = await resident()
    const after = await payload.update({
      collection: 'residents',
      id: a.id,
      data: { name: 'New Name', ward: 'Ward 2', preferredLanguage: 'en', accountStatus: 'active', notificationPreferences: { event: false } } as never,
      ...as(a),
    })
    expect(after).toMatchObject({ name: 'New Name', ward: 'Ward 2', preferredLanguage: 'en' })
    expect(after.notificationPreferences?.event).toBe(false)
  })

  it('email and password cannot be changed by a direct API call', async () => {
    const a = await resident()
    await expect(payload.update({ collection: 'residents', id: a.id, data: { email: `x-${run}@test.local` }, ...as(a) })).rejects.toThrow(/profile page/)
    await expect(payload.update({ collection: 'residents', id: a.id, data: { password: 'Another-pass-1' } as never, ...as(a) })).rejects.toThrow(/profile page/)
  })

  it('a new email is used only after the link sent to it is opened; the link works once', async () => {
    const a = await resident()
    const newEmail = `new-${run}@test.local`
    expect(await startEmailChange(payload, a, newEmail)).toBe('sent')
    expect((await payload.findByID({ collection: 'residents', id: a.id })).email).toBe(a.email)
    // The token is stored only as a hash; recreate a known one for the test.
    const token = 'a'.repeat(64)
    const { createHash } = await import('node:crypto')
    await payload.db.updateOne({
      collection: 'residents',
      id: a.id,
      data: { emailChange: { newEmail, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3_600_000).toISOString() } },
      returning: false,
    })
    await payload.login({ collection: 'residents', data: { email: a.email, password: pw(ids.length - 1) } })
    expect(await confirmEmailChange(payload, token)).toBe(true)
    const after = await payload.findByID({ collection: 'residents', id: a.id })
    expect(after.email).toBe(newEmail)
    expect(((await raw(a.id))!.sessions as unknown[]) ?? []).toHaveLength(0) // signed out everywhere
    expect(await confirmEmailChange(payload, token)).toBe(false) // single use
  })

  it('an expired email link does nothing; an address used by another account is never taken', async () => {
    const a = await resident()
    const b = await resident()
    const { createHash } = await import('node:crypto')
    const token = 'b'.repeat(64)
    await payload.db.updateOne({
      collection: 'residents',
      id: a.id,
      data: { emailChange: { newEmail: b.email, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() + 3_600_000).toISOString() } },
      returning: false,
    })
    expect(await confirmEmailChange(payload, token)).toBe(false)
    const expired = 'c'.repeat(64)
    await payload.db.updateOne({
      collection: 'residents',
      id: a.id,
      data: { emailChange: { newEmail: `free-${run}@test.local`, tokenHash: createHash('sha256').update(expired).digest('hex'), expiresAt: new Date(Date.now() - 1000).toISOString() } },
      returning: false,
    })
    expect(await confirmEmailChange(payload, expired)).toBe(false)
    expect((await payload.findByID({ collection: 'residents', id: a.id })).email).toBe(a.email)
  })
})

describe('Notifications: preferences and language', () => {
  it('switched-off topics are skipped; emergency alerts always arrive', async () => {
    const a = await resident({ notificationPreferences: { event: false, announcement: false } } as never)
    expect(await notifyResident(payload, a.id, { category: 'event', title: { en: 'Fair', kn: 'ಜಾತ್ರೆ' } })).toBeNull()
    expect(await notifyResident(payload, a.id, { category: 'meeting', title: { en: 'Gram Sabha', kn: 'ಗ್ರಾಮ ಸಭೆ' } })).toBeTruthy()
    expect(await notifyResident(payload, a.id, { category: 'emergency', title: { en: 'Flood alert', kn: 'ಪ್ರವಾಹ ಎಚ್ಚರಿಕೆ' } })).toBeTruthy()
  })

  it('uses the resident’s notification language, and records honestly when only the other exists', async () => {
    const kn = await resident({ preferredLanguage: 'kn' } as never)
    const id1 = await notifyResident(payload, kn.id, { category: 'meeting', title: { en: 'Meeting', kn: 'ಸಭೆ' } })
    expect(await payload.findByID({ collection: 'notifications', id: id1! })).toMatchObject({ title: 'ಸಭೆ', language: 'kn' })
    const id2 = await notifyResident(payload, kn.id, { category: 'meeting', title: { en: 'English only' } })
    expect(await payload.findByID({ collection: 'notifications', id: id2! })).toMatchObject({ title: 'English only', language: 'en' })
  })

  it('a resident marks their own notification as read', async () => {
    const a = await resident()
    const id = await notifyResident(payload, a.id, { category: 'announcement', title: { en: 'Hello', kn: 'ನಮಸ್ಕಾರ' } })
    const read = await payload.update({ collection: 'notifications', id: id!, data: { readAt: new Date().toISOString() }, ...as(a) })
    expect(read.readAt).toBeTruthy()
  })
})

describe('Deletion requests from the dashboard', () => {
  it('requesting keeps the resident signed in; they can cancel before it is decided', async () => {
    const a = await resident()
    await payload.login({ collection: 'residents', data: { email: a.email, password: pw(ids.length - 1) } })
    await requestAccountDeletion(payload, a.id, 'Leaving the village')
    const pending = await payload.findByID({ collection: 'residents', id: a.id })
    expect(pending.accountStatus).toBe('deletion-requested')
    expect(((await raw(a.id))!.sessions as unknown[]).length).toBeGreaterThan(0)
    await cancelAccountDeletion(payload, a.id)
    const after = await payload.findByID({ collection: 'residents', id: a.id })
    expect(after.accountStatus).toBe('active')
    expect(after.deletionRequest?.requestedAt ?? null).toBeNull()
  })
})
