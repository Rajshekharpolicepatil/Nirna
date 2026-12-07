import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { submissionNotice } from '@/email/officeNotices'
import { notifySubmission } from '@/lib/residentServices/notices'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

import { fillResidentServicesTexts } from '../helpers/residentServicesTexts'

/**
 * Phase 2, Stage 2.2 — Panchayat Feedback: the full review cycle and the resident's website
 * notices (right person, right language, topic choices respected, never twice). LOCAL database.
 */
let payload: Payload
const run = `fb${Date.now().toString(36)}`
const PASSWORD = 'Mango-grove-8812-Wy'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[] }
let staff: User
let viewOnly: User
let english: Resident
let kannada: Resident
let category: number

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })

async function makeResident(tag: string, extra: Record<string, unknown>) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `fb-${tag}-${run}@test.local`, password: PASSWORD, name: `Feedback ${tag}`, accountStatus: 'active', _verified: true, ...extra } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r
}

async function feedback(r: Resident, title = `Office hours ${run}`) {
  const doc = await payload.create({
    collection: 'resident-submissions',
    data: { kind: 'panchayat_feedback', category, title, description: 'The office opens late on Mondays, which is hard for workers.' } as never,
    overrideAccess: false,
    user: { ...r, collection: 'residents' } as never,
    context: { [RESIDENT_SERVICE_ACTION]: 'create' },
  })
  made.submissions.push(doc.id)
  return doc
}

const noticesFor = async (r: Resident) =>
  (
    await payload.find({
      collection: 'notifications',
      where: { recipientResident: { equals: r.id } },
      sort: 'createdAt',
      limit: 100,
      depth: 0,
      overrideAccess: true,
    })
  ).docs

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await fillResidentServicesTexts(payload)
  const c = await payload.create({ collection: 'complaint-categories', locale: 'kn', data: { name: `Office ${run}`, status: 'active', usedFor: ['feedback'] } as never })
  made.categories.push(c.id)
  category = c.id
  const u = await payload.create({
    collection: 'users',
    data: {
      email: `fb-staff-${run}@test.local`,
      password: PASSWORD,
      name: 'Feedback Officer',
      role: 'staff',
      accountStatus: 'active',
      permissions: [{ module: 'feedback', viewScope: 'all', modifyScope: 'all', view: true, create: false, edit: true, publish: true, delete: false }],
    } as never,
  })
  made.users.push(u.id)
  staff = (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
  const v = await payload.create({
    collection: 'users',
    data: {
      email: `fb-view-${run}@test.local`,
      password: PASSWORD,
      name: 'Feedback Viewer',
      role: 'staff',
      accountStatus: 'active',
      permissions: [{ module: 'feedback', viewScope: 'all', modifyScope: 'all', view: true, create: false, edit: false, publish: false, delete: false }],
    } as never,
  })
  made.users.push(v.id)
  viewOnly = (await payload.update({ collection: 'users', id: v.id, data: { accountStatus: 'active' } as never })) as User
  english = await makeResident('en', { preferredLanguage: 'en' })
  kannada = await makeResident('kn', { preferredLanguage: 'kn' })
})

afterAll(async () => {
  await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
  await payload.delete({ collection: 'submission-updates', where: { submission: { in: made.submissions } }, overrideAccess: true }).catch(() => undefined)
  await payload.delete({ collection: 'resident-submissions', where: { id: { in: made.submissions } }, overrideAccess: true }).catch(() => undefined)
  for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Feedback review cycle with website notices', () => {
  it('received → under review → reply → responded → closed, each told to the resident once, in English', async () => {
    const doc = await feedback(english)
    const ref = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asUser(staff) })
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'reply', message: 'Thank you, we will open at 9 from next week.' } as never, ...asUser(staff) })
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'internal_note', message: 'Check staff rota' } as never, ...asUser(staff) })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'resolved' } as never, ...asUser(staff) })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'closed' } as never, ...asUser(staff) })

    const notices = (await noticesFor(english)).filter((n) => n.title.includes(ref))
    expect(notices.map((n) => n.title)).toEqual([
      `We received ${ref}`,
      `${ref}: Under review`,
      `New reply to ${ref}`,
      `The Panchayat answered ${ref}`,
      `${ref} is closed`,
    ])
    for (const n of notices) {
      expect(n).toMatchObject({ category: 'feedback', language: 'en', link: `/en/resident/submissions/${ref}` })
      expect(n.message).toBe('Open it to see the details.')
    }
    // The internal note never produced a notice or reached the resident's text.
    expect(JSON.stringify(notices)).not.toContain('rota')
  })

  it('a Kannada-speaking resident is told in Kannada, with a Kannada link', async () => {
    const doc = await feedback(kannada)
    const ref = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    const [received] = (await noticesFor(kannada)).filter((n) => n.title.includes(ref))
    expect(received).toMatchObject({ title: `${ref} ನಮಗೆ ತಲುಪಿದೆ`, language: 'kn', link: `/kn/resident/submissions/${ref}` })
  })

  it('switching off the feedback topic stops these notices; other residents are unaffected', async () => {
    const quiet = await makeResident('quiet', { preferredLanguage: 'en', notificationPreferences: { feedback: false } })
    const doc = await feedback(quiet)
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asUser(staff) })
    expect(await noticesFor(quiet)).toHaveLength(0)
  })

  it('the same notice is never stored twice (a repeated save)', async () => {
    const doc = await feedback(english, `Twice ${run}`)
    const stored = await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })
    const req = { payload, context: {} } as never
    await notifySubmission(req, stored as never, 'received', 'received')
    await notifySubmission(req, stored as never, 'received', 'received')
    const same = (await noticesFor(english)).filter((n) => n.title === `We received ${stored.reference}`)
    expect(same).toHaveLength(1)
  })

  it('genuine criticism is rejected only with a listed reason, and the resident is told', async () => {
    const doc = await feedback(english, `Rude counter staff ${run}`)
    const ref = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'rejected' } as never, ...asUser(staff) }),
    ).rejects.toThrow()
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'rejected', rejectionReason: 'duplicate' } as never, ...asUser(staff) })
    expect((await noticesFor(english)).map((n) => n.title)).toContain(`${ref} was not accepted`)
  })

  it('View-only staff can read feedback but not change, reply or note it', async () => {
    const doc = await feedback(english, `View only ${run}`)
    expect((await payload.find({ collection: 'resident-submissions', where: { id: { equals: doc.id } }, ...asUser(viewOnly) })).docs).toHaveLength(1)
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asUser(viewOnly) }),
    ).rejects.toThrow()
    for (const type of ['reply', 'internal_note']) {
      await expect(
        payload.create({ collection: 'submission-updates', data: { submission: doc.id, type, message: 'x' } as never, ...asUser(viewOnly) }),
        type,
      ).rejects.toThrow()
    }
  })
})

describe('Office email', () => {
  it('names the reference and the service only — never the resident or their words', () => {
    const notice = submissionNotice({ id: 42, reference: 'FB-2026-000042', kindLabel: 'Panchayat feedback' })
    expect(notice.subject).toContain('FB-2026-000042')
    expect(notice.path).toBe('/admin/collections/resident-submissions/42')
    expect(`${notice.subject} ${notice.heading} ${notice.body}`).not.toMatch(/office opens late/i)
  })
})
