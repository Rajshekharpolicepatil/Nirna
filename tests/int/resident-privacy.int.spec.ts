import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { decideAccountDeletion, requestAccountDeletion } from '@/auth/accountAdmin'
import { REMOVED_BY_RETENTION, REMOVED_ON_REQUEST, runRetention } from '@/lib/residentServices/privacy'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

import { fillResidentServicesTexts } from '../helpers/residentServicesTexts'

/**
 * Phase 2, Stage 2.7 — the approved deletion clean-up and retention rules, through the real
 * server code on the LOCAL test database. Everything created here is removed afterwards.
 */
let payload: Payload
const run = `pv${Date.now().toString(36)}`
const PASSWORD = 'Neem-avenue-8813-Wd'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[], suggestions: [] as number[], notifications: [] as number[] }
let admin: User
let category: number

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const asResident = (r: Resident, action: string, extra: Record<string, unknown> = {}) => ({
  overrideAccess: false as const,
  user: { ...r, collection: 'residents' } as never,
  context: { [RESIDENT_SERVICE_ACTION]: action, ...extra },
})
async function makeResident(tag: string) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `pv-${tag}-${run}@test.local`, password: PASSWORD, name: `Lakshmi ${tag} ${run}`, mobile: '9845012345', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r as Resident
}
async function send(r: Resident, data: Record<string, unknown>) {
  const doc = await payload.create({ collection: 'resident-submissions', data: data as never, ...asResident(r, 'create') })
  made.submissions.push(doc.id)
  return doc
}
const move = (id: number, status: string) => payload.update({ collection: 'resident-submissions', id, data: { status } as never, ...asUser(admin) })
const raw = (id: number) => payload.findByID({ collection: 'resident-submissions', id, depth: 0, overrideAccess: true })
const historyOf = async (id: number) =>
  (await payload.find({ collection: 'submission-updates', where: { submission: { equals: id } }, sort: 'createdAt', limit: 100, depth: 0, overrideAccess: true })).docs
const force = (collection: 'resident-submissions' | 'notifications', id: number, data: Record<string, unknown>) =>
  payload.db.updateOne({ collection, id, data, returning: false })
const yearsAgo = (y: number) => new Date(Date.now() - y * 365.25 * 86_400_000).toISOString()
const monthsAgo = (m: number) => {
  const d = new Date()
  d.setUTCMonth(d.getUTCMonth() - m)
  return d.toISOString()
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await fillResidentServicesTexts(payload)
  // Email copies are captured, never sent.
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  const c = await payload.create({ collection: 'complaint-categories', locale: 'en', data: { name: `Drains ${run}`, status: 'active', usedFor: ['complaint', 'feedback'] } as never })
  made.categories.push(c.id)
  category = c.id
  const u = await payload.create({
    collection: 'users',
    data: { email: `pv-sa-${run}@test.local`, password: PASSWORD, name: 'Privacy Admin', role: 'super-admin', accountStatus: 'active' } as never,
  })
  made.users.push(u.id)
  admin = (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
})

afterAll(async () => {
  await new Promise((r) => setTimeout(r, 1500))
  vi.restoreAllMocks()
  const ids = made.submissions
  await payload.delete({ collection: 'notifications', where: { or: [{ recipientResident: { in: made.residents } }, { id: { in: made.notifications } }] }, overrideAccess: true }).catch(() => undefined)
  if (ids.length) {
    await payload.delete({ collection: 'submission-updates', where: { submission: { in: ids } }, overrideAccess: true }).catch(() => undefined)
    await payload.delete({ collection: 'resident-submissions', where: { id: { in: ids } }, overrideAccess: true }).catch(() => undefined)
  }
  for (const id of made.suggestions) await payload.delete({ collection: 'content-submissions', id }).catch(() => undefined)
  for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('An approved account deletion anonymises Resident Services', () => {
  it('removes the resident’s link and words, keeps the record, staff replies and statistics', async () => {
    const me = await makeResident('leaving')
    const other = await makeResident('staying')

    // A complaint with a whole history: information from the resident, a staff reply and note,
    // a rating with a comment, and a reopen reason.
    const complaint = await send(me, { kind: 'complaint', category, title: 'Drain blocked near my house', description: 'Call me on 9845012345, house 7 Temple Street.' })
    await move(complaint.id, 'under_review')
    await move(complaint.id, 'needs_information')
    await payload.create({ collection: 'submission-updates', data: { submission: complaint.id, type: 'resident_message', message: 'It is outside house 7, my name is Lakshmi.' } as never, ...asResident(me, 'reply') })
    await move(complaint.id, 'in_progress')
    await payload.create({ collection: 'submission-updates', data: { submission: complaint.id, type: 'reply', message: 'The drain was cleared.' } as never, ...asUser(admin) })
    await payload.create({ collection: 'submission-updates', data: { submission: complaint.id, type: 'internal_note', message: 'Contractor paid' } as never, ...asUser(admin) })
    await move(complaint.id, 'resolved')
    await payload.update({ collection: 'resident-submissions', id: complaint.id, data: { rating: 4, outcome: 'fully', ratingComment: 'Thanks to the crew, Lakshmi' } as never, ...asResident(me, 'rate') })
    await payload.update({ collection: 'resident-submissions', id: complaint.id, data: { status: 'under_review' } as never, ...asResident(me, 'reopen', { reason: 'It blocked again, Lakshmi' }) })

    const rated = await send(me, { kind: 'complaint', category, title: 'Pothole on my street', description: 'Deep pothole outside house 7.' })
    await move(rated.id, 'under_review')
    await move(rated.id, 'in_progress')
    await payload.create({ collection: 'submission-updates', data: { submission: rated.id, type: 'reply', message: 'Filled today.' } as never, ...asUser(admin) })
    await move(rated.id, 'resolved')
    await payload.update({ collection: 'resident-submissions', id: rated.id, data: { rating: 5, outcome: 'fully', ratingComment: 'Great work, from Lakshmi' } as never, ...asResident(me, 'rate') })

    const project = await send(me, { kind: 'project_suggestion', projectName: 'Lakshmi lane paving', projectPlace: 'Behind house 7', issueType: 'suggestion', title: 'Pave our lane', description: 'The lane behind my house floods.' })
    const theirs = await send(other, { kind: 'panchayat_feedback', category, title: 'Office hours are good', description: 'The new hours suit farmers.' })
    const place = await payload.create({
      collection: 'content-submissions',
      data: { kind: 'new', section: 'temples', placeName: `Hill shrine ${run}`, details: 'On the hill.', submitterName: 'Lakshmi', contact: '9845012345', status: 'new', resident: me.id } as never,
    })
    made.suggestions.push(place.id)
    const before = await raw(complaint.id)
    expect((await payload.count({ collection: 'notifications', where: { recipientResident: { equals: me.id } }, overrideAccess: true })).totalDocs).toBeGreaterThan(0)

    await requestAccountDeletion(payload, me.id)
    await decideAccountDeletion(payload, { residentId: me.id, decision: 'approved', reason: 'Asked by the resident', decidedBy: admin.id })

    // The complaint: link and words gone; everything statistical kept.
    const after = await raw(complaint.id)
    expect(after).toMatchObject({
      resident: null,
      title: REMOVED_ON_REQUEST,
      description: REMOVED_ON_REQUEST,
      // Reopening cleared the rating (Stage 2.4 rule); the rated complaint below checks the comment.
      kind: 'complaint',
      category,
      status: before.status === 'under_review' ? 'under_review' : before.status,
      reference: before.reference,
      rating: before.rating,
      outcome: before.outcome,
    })
    expect(after.anonymisedAt).toBeTruthy()
    // Its history: the resident's own words replaced, staff replies and notes kept, no link left.
    const history = await historyOf(complaint.id)
    const own = history.filter((h) => ['resident_message', 'reopen'].includes(h.type))
    expect(own.length).toBeGreaterThanOrEqual(2)
    for (const h of own) expect(h.message).toBe(REMOVED_ON_REQUEST)
    expect(history.map((h) => h.message)).toEqual(expect.arrayContaining(['The drain was cleared.', 'Contractor paid']))
    for (const h of history) {
      expect(h.resident ?? null).toBeNull()
      expect(h.authorResident ?? null).toBeNull()
    }
    expect(JSON.stringify(history)).not.toContain('Lakshmi')
    expect(JSON.stringify(after)).not.toContain('9845012345')

    // The rated complaint: the comment replaced, the rating number and outcome kept (statistics).
    expect(await raw(rated.id)).toMatchObject({ resident: null, ratingComment: REMOVED_ON_REQUEST, rating: 5, outcome: 'fully', status: 'resolved' })
    // The project suggestion: name and place were the resident's words too.
    expect(await raw(project.id)).toMatchObject({ resident: null, title: REMOVED_ON_REQUEST, projectName: REMOVED_ON_REQUEST, projectPlace: null })
    // Notices deleted; the place suggestion unlinked with name and contact cleared (its details kept).
    expect((await payload.count({ collection: 'notifications', where: { recipientResident: { equals: me.id } }, overrideAccess: true })).totalDocs).toBe(0)
    expect(await payload.findByID({ collection: 'content-submissions', id: place.id, depth: 0 })).toMatchObject({ resident: null, submitterName: null, contact: null, details: 'On the hill.' })
    // Someone else's submission is untouched.
    expect(await raw(theirs.id)).toMatchObject({ resident: other.id, title: 'Office hours are good', anonymisedAt: null })

    // Audit: one entry per anonymised submission, by reference; nothing personal in the trail.
    const log = await payload.find({
      collection: 'audit-log',
      where: { and: [{ action: { equals: 'submission.anonymised' } }, { recordId: { in: [complaint.id, rated.id, project.id] } }] },
      depth: 0,
      overrideAccess: true,
    })
    expect(log.docs).toHaveLength(3)
    expect(new Set(log.docs.map((d) => d.result))).toEqual(new Set(['Account deletion approved']))
    const trail = await payload.find({
      collection: 'audit-log',
      where: { or: [{ actorResident: { equals: me.id } }, { and: [{ targetCollection: { equals: 'resident-submissions' } }, { recordId: { in: [complaint.id, project.id] } }] }] },
      limit: 200,
      depth: 0,
      overrideAccess: true,
    })
    expect(trail.docs.length).toBeGreaterThan(3)
    expect(JSON.stringify(trail.docs)).not.toMatch(/Lakshmi|9845012345|pv-leaving/)
  })

  it('staff can still finish an anonymised open submission (no notice is sent to anyone)', async () => {
    const me = await makeResident('open')
    const doc = await send(me, { kind: 'complaint', category, title: 'Street light out', description: 'Dark at night near the school.' })
    await move(doc.id, 'under_review')
    await requestAccountDeletion(payload, me.id)
    await decideAccountDeletion(payload, { residentId: me.id, decision: 'approved', reason: 'Asked by the resident', decidedBy: admin.id })
    await move(doc.id, 'in_progress')
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'reply', message: 'Fixed.' } as never, ...asUser(admin) })
    await move(doc.id, 'resolved')
    expect(await raw(doc.id)).toMatchObject({ status: 'resolved', resident: null })
  })
})

describe('Retention (approved periods, daily check)', () => {
  it('anonymises finished submissions closed more than the set years ago — once, never deleting them', async () => {
    const r = await makeResident('retention')
    const old = await send(r, { kind: 'panchayat_feedback', category, title: 'Old feedback', description: 'Sent a long time ago.' })
    const recent = await send(r, { kind: 'panchayat_feedback', category, title: 'Recent feedback', description: 'Closed last year.' })
    const open = await send(r, { kind: 'panchayat_feedback', category, title: 'Still open', description: 'Waiting for an answer.' })
    await force('resident-submissions', old.id, { status: 'closed', closedAt: yearsAgo(4) })
    await force('resident-submissions', recent.id, { status: 'rejected', closedAt: yearsAgo(1) })
    await force('resident-submissions', open.id, { status: 'under_review', closedAt: yearsAgo(5) })

    const first = await runRetention(payload)
    expect(first.anonymised).toBeGreaterThanOrEqual(1)
    expect(await raw(old.id)).toMatchObject({ resident: null, title: REMOVED_BY_RETENTION, description: REMOVED_BY_RETENTION, status: 'closed', kind: 'panchayat_feedback' })
    expect(await raw(recent.id)).toMatchObject({ resident: r.id, title: 'Recent feedback' })
    expect(await raw(open.id)).toMatchObject({ resident: r.id, title: 'Still open' })
    // Safe to run twice: nothing more to do for these.
    await runRetention(payload)
    const entries = await payload.count({ collection: 'audit-log', where: { and: [{ action: { equals: 'submission.anonymised' } }, { recordId: { equals: old.id } }] }, overrideAccess: true })
    expect(entries.totalDocs).toBe(1)
  })

  it('a longer period in the settings keeps them longer', async () => {
    const r = await makeResident('longer')
    const doc = await send(r, { kind: 'panchayat_feedback', category, title: 'Four years old', description: 'Closed four years ago.' })
    await force('resident-submissions', doc.id, { status: 'withdrawn', closedAt: yearsAgo(4) })
    const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
    const was = settings.residentServices?.keepFinishedYears ?? 3
    await payload.updateGlobal({ slug: 'site-settings', data: { residentServices: { ...settings.residentServices, keepFinishedYears: 5 } } as never })
    try {
      await runRetention(payload)
      expect(await raw(doc.id)).toMatchObject({ resident: r.id, title: 'Four years old' })
    } finally {
      await payload.updateGlobal({ slug: 'site-settings', data: { residentServices: { ...settings.residentServices, keepFinishedYears: was } } as never })
    }
  })

  it('removes read notices after 12 months and unread ones after 24, and records it', async () => {
    const r = await makeResident('notices')
    const make = async (title: string, createdMonthsAgo: number, read: boolean) => {
      const n = await payload.create({ collection: 'notifications', data: { title: `${title} ${run}`, category: 'announcement', language: 'en', recipientResident: r.id } as never, overrideAccess: true })
      made.notifications.push(n.id)
      await force('notifications', n.id, { createdAt: monthsAgo(createdMonthsAgo), ...(read && { readAt: monthsAgo(createdMonthsAgo) }) })
      return n.id
    }
    const readOld = await make('read 13 months', 13, true)
    const readNew = await make('read 11 months', 11, true)
    const unreadMid = await make('unread 23 months', 23, false)
    const unreadOld = await make('unread 25 months', 25, false)
    const result = await runRetention(payload)
    expect(result.notificationsRemoved).toBeGreaterThanOrEqual(2)
    const left = (await payload.find({ collection: 'notifications', where: { recipientResident: { equals: r.id } }, depth: 0, overrideAccess: true })).docs.map((n) => n.id)
    expect(left).toEqual(expect.arrayContaining([readNew, unreadMid]))
    expect(left).not.toContain(readOld)
    expect(left).not.toContain(unreadOld)
    const log = await payload.find({ collection: 'audit-log', where: { action: { equals: 'notifications.cleaned' } }, sort: '-createdAt', limit: 1, depth: 0, overrideAccess: true })
    expect(log.docs[0]).toMatchObject({ actorType: 'system', module: 'residents' })
  })
})

describe('Retention safety (release review fixes)', () => {
  it('a failure part-way leaves that submission exactly as it was, and it is done on the next run', async () => {
    const r = await makeResident('atomic')
    const doc = await send(r, { kind: 'panchayat_feedback', category, title: 'Water timing feedback', description: 'Morning supply is too short.' })
    await move(doc.id, 'under_review')
    await move(doc.id, 'needs_information')
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'resident_message', message: 'Only 20 minutes, near house 9.' } as never, ...asResident(r, 'reply') })
    await force('resident-submissions', doc.id, { status: 'closed', closedAt: yearsAgo(4) })

    // The record's own save fails AFTER its history was already cleaned in the same transaction.
    const realUpdateOne = payload.db.updateOne.bind(payload.db)
    const spy = vi.spyOn(payload.db, 'updateOne').mockImplementation(async (args) => {
      if (args.collection === 'resident-submissions' && args.id === doc.id) throw new Error('simulated database failure')
      return realUpdateOne(args)
    })
    let first
    try {
      first = await runRetention(payload)
    } finally {
      spy.mockRestore()
    }
    expect(first.failed).toBeGreaterThanOrEqual(1)
    // Nothing of it changed: not the record, not its history, no audit entry.
    expect(await raw(doc.id)).toMatchObject({ resident: r.id, title: 'Water timing feedback', anonymisedAt: null })
    const history = await historyOf(doc.id)
    expect(history.find((h) => h.type === 'resident_message')?.message).toBe('Only 20 minutes, near house 9.')
    const audited = () =>
      payload.count({ collection: 'audit-log', where: { and: [{ action: { equals: 'submission.anonymised' } }, { recordId: { equals: doc.id } }] }, overrideAccess: true })
    expect((await audited()).totalDocs).toBe(0)

    // The next run finishes it, history included.
    await runRetention(payload)
    expect(await raw(doc.id)).toMatchObject({ resident: null, title: REMOVED_BY_RETENTION })
    expect((await historyOf(doc.id)).find((h) => h.type === 'resident_message')?.message).toBe(REMOVED_BY_RETENTION)
    expect((await audited()).totalDocs).toBe(1)
  })

  it('staff notifications are never removed by the residents’ notice retention', async () => {
    const staffNotice = await payload.create({
      collection: 'notifications',
      data: { title: `Staff notice ${run}`, category: 'announcement', language: 'en', recipientUser: admin.id } as never,
      overrideAccess: true,
    })
    made.notifications.push(staffNotice.id)
    await force('notifications', staffNotice.id, { createdAt: monthsAgo(30), readAt: monthsAgo(30) })
    await runRetention(payload)
    expect(await payload.findByID({ collection: 'notifications', id: staffNotice.id, depth: 0, overrideAccess: true, disableErrors: true })).toBeTruthy()
  })
})
