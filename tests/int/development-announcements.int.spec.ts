import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { archivedAnnouncements, getAnnouncement, liveAnnouncements } from '@/components/development/announcements'
import { deliverDueAnnouncements, resetDeliveryThrottle } from '@/lib/announcements/deliver'
import type { Announcement, Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 3, Stage 3.5 — Announcements and emergency alerts through the real server rules (Local API
 * with each person's access, as REST applies): permissions, emergency rules, timing checked when
 * read, expiry and history, one notice per resident (topics; emergency always), scheduled
 * delivery, audit. LOCAL test database; everything removed after.
 */
let payload: Payload
const run = `an${Date.now().toString(36)}`
const PASSWORD = 'Ashoka-path-2290-Mv'
const made = { users: [] as number[], residents: [] as number[], announcements: [] as number[] }
let editor: User // Announcements: view, create, edit (no publish)
let publisher: User // Announcements: view, create, edit, publish
let listening: Resident
let quiet: Resident // switched the "Announcement" topic off (emergency cannot be switched off)

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const PUBLIC = { overrideAccess: false as const, user: null }
const grant = (...actions: string[]) => ({ module: 'announcements', viewScope: 'all', modifyScope: 'all', ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])) })
const hours = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()
async function makeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({ collection: 'users', data: { email: `an-${tag}-${run}@test.local`, password: PASSWORD, name: `Ann ${tag}`, role, accountStatus: 'active', ...extra } as never })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function makeResident(tag: string, prefs: Record<string, boolean> = {}) {
  const r = (await payload.create({
    collection: 'residents',
    data: { email: `an-${tag}-${run}@test.local`, password: PASSWORD, name: `Resident ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en', notificationPreferences: prefs } as never,
    disableVerificationEmail: true,
  })) as Resident
  made.residents.push(r.id)
  return r
}
async function draft(data: Record<string, unknown> = {}, by: User = editor) {
  const a = (await payload.create({
    collection: 'announcements',
    locale: 'en',
    draft: true,
    data: { title: `Water cut ${run} ${made.announcements.length}`, category: 'water', summary: 'No water on Tuesday morning.', ...data } as never,
    ...asUser(by),
  })) as Announcement
  made.announcements.push(a.id)
  return a
}
const publish = (id: number, data: Record<string, unknown> = {}, by: User = publisher) =>
  payload.update({ collection: 'announcements', id, locale: 'en', data: { _status: 'published', ...data } as never, ...asUser(by) }) as Promise<Announcement>
const noticesFor = async (residentId: number, id: number) =>
  (await payload.find({ collection: 'notifications', where: { and: [{ recipientResident: { equals: residentId } }, { dedupeKey: { equals: `announcement:${id}:${residentId}` } }] }, depth: 0, overrideAccess: true })).docs
const publicIds = async (ids: number[]) => (await payload.find({ collection: 'announcements', where: { id: { in: ids } }, ...PUBLIC })).docs.map((d) => d.id)

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  editor = await makeUser('editor', 'staff', { permissions: [grant('view', 'create', 'edit')] })
  publisher = await makeUser('publisher', 'staff', { permissions: [grant('view', 'create', 'edit', 'publish', 'delete')] })
  listening = await makeResident('listening')
  quiet = await makeResident('quiet', { announcement: false })
})

afterAll(async () => {
  vi.restoreAllMocks()
  for (const id of made.announcements) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `announcement:${id}:` } }, overrideAccess: true }).catch(() => undefined)
  for (const [collection, ids] of [['announcements', made.announcements], ['users', made.users], ['residents', made.residents]] as const)
    for (const id of ids) await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined)
})

describe('who may do what', () => {
  it('editors draft; only Publish-holders publish; others cannot touch announcements', async () => {
    const a = await draft()
    expect(a._status).toBe('draft')
    await expect(publish(a.id, {}, editor)).rejects.toThrow(/permission to publish/)
    expect((await publish(a.id)).issuedByRole).toBe('staff')
    const newsOnly = await makeUser('news', 'staff', { permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: false }] })
    for (const [who, opts] of [['staff without Announcements', asUser(newsOnly)], ['public', PUBLIC]] as const) {
      await expect(payload.create({ collection: 'announcements', data: { title: 'x', category: 'general' } as never, ...opts }), who).rejects.toThrow()
      await expect(payload.update({ collection: 'announcements', id: a.id, data: { title: 'changed' } as never, ...opts }), who).rejects.toThrow()
    }
  })

  it('emergency alerts need Publish even as a draft, and an expiry of at most 7 days', async () => {
    await expect(draft({ category: 'emergency', expiresAt: hours(5) }, editor)).rejects.toThrow(/Publish permission/)
    await expect(draft({ category: 'emergency' }, publisher)).rejects.toThrow(/need an expiry/)
    await expect(draft({ category: 'emergency', expiresAt: hours(24 * 8) }, publisher)).rejects.toThrow(/at most 7 days/)
    await expect(draft({ publishFrom: hours(5), expiresAt: hours(2) })).rejects.toThrow(/after the "publish from"/)
    expect((await draft({ category: 'emergency', expiresAt: hours(12) }, publisher)).id).toBeTruthy()
  })
})

describe('timing, expiry and history', () => {
  it('drafts and scheduled announcements are hidden until their time; never internal fields', async () => {
    const d = await draft()
    const later = await draft({ publishFrom: hours(3) })
    await publish(later.id)
    const now = await draft({ internalNotes: 'call the lineman 98450 77777' })
    await publish(now.id)
    expect(await publicIds([d.id, later.id, now.id])).toEqual([now.id])
    const one = (await payload.findByID({ collection: 'announcements', id: now.id, ...PUBLIC })) as unknown as Record<string, unknown>
    for (const field of ['internalNotes', 'noticesSentAt', 'assignedTo']) expect(one[field], field).toBeUndefined()
    expect(JSON.stringify(one)).not.toContain('98450')
    // Moving "publish from" into the past makes it visible at once.
    await publish(later.id, { publishFrom: hours(-1) })
    expect((await publicIds([later.id])).length).toBe(1)
  })

  it('an expired announcement leaves the live list but stays in the history and on its page', async () => {
    const a = await draft({ category: 'road', publishFrom: hours(-5), expiresAt: hours(-1) })
    await publish(a.id)
    expect((await liveAnnouncements('en', { category: 'road' })).map((x) => x.id)).not.toContain(a.id)
    expect((await archivedAnnouncements('en', { category: 'road', page: 1 })).docs.map((x) => x.id)).toContain(a.id)
    expect((await getAnnouncement(a.slug, 'en'))?.id).toBe(a.id)
    const live = await draft({ category: 'road', expiresAt: hours(5) })
    await publish(live.id)
    expect((await liveAnnouncements('en', { category: 'road' })).map((x) => x.id)).toContain(live.id)
  })
})

describe('notices to residents', () => {
  it('publishing tells residents once (topic respected); a re-save tells nobody again', async () => {
    const a = await draft()
    expect(await noticesFor(listening.id, a.id)).toHaveLength(0)
    await publish(a.id)
    const [n] = await noticesFor(listening.id, a.id)
    expect(n).toMatchObject({ category: 'announcement', link: `/en/announcements/${a.slug}` })
    expect(await noticesFor(quiet.id, a.id)).toHaveLength(0)
    await publish(a.id, { summary: 'Corrected time' })
    expect(await noticesFor(listening.id, a.id)).toHaveLength(1)
  })

  it('emergency alerts reach everyone, even residents who switched announcements off; audited', async () => {
    const a = await draft({ category: 'emergency', expiresAt: hours(6), title: `Flood warning ${run}` }, publisher)
    await publish(a.id)
    expect(await noticesFor(quiet.id, a.id)).toHaveLength(1)
    expect((await noticesFor(listening.id, a.id))[0]!.category).toBe('emergency')
    const audit = await payload.find({ collection: 'audit-log', where: { and: [{ targetCollection: { equals: 'announcements' } }, { recordId: { equals: String(a.id) } }] }, depth: 0, overrideAccess: true, limit: 50 })
    expect(audit.docs.map((x) => x.action)).toEqual(expect.arrayContaining(['announcement.emergency_issued', 'announcement.notices_sent']))
  })

  it('a scheduled announcement notifies when its time has come (on the next visit), once', async () => {
    const a = await draft({ publishFrom: hours(2) })
    await publish(a.id)
    expect(await noticesFor(listening.id, a.id)).toHaveLength(0)
    resetDeliveryThrottle()
    await deliverDueAnnouncements(payload)
    expect(await noticesFor(listening.id, a.id)).toHaveLength(0) // not yet
    // Time passes: move its moment into the past, as the clock would.
    await payload.db.updateOne({ collection: 'announcements', id: a.id, data: { liveFrom: hours(-0.1) } })
    resetDeliveryThrottle()
    await deliverDueAnnouncements(payload)
    expect(await noticesFor(listening.id, a.id)).toHaveLength(1)
    resetDeliveryThrottle()
    await deliverDueAnnouncements(payload)
    expect(await noticesFor(listening.id, a.id)).toHaveLength(1)
    // A later edit keeps the "notified" mark (it is read from the published record).
    await publish(a.id, { summary: 'Updated' })
    expect(await noticesFor(listening.id, a.id)).toHaveLength(1)
    const full = await payload.findByID({ collection: 'announcements', id: a.id, depth: 0, overrideAccess: true })
    expect(full.noticesSentAt).toBeTruthy()
  })
})
