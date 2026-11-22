import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { notifyResident } from '@/lib/notifications/notifyResident'
import { sendEmailCopy } from '@/lib/residentServices/emailCopy'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

import { fillResidentServicesTexts } from '../helpers/residentServicesTexts'

/**
 * Phase 2, Stage 2.6 — notices and their email copies (D11), and the office's review of place
 * suggestions. Through the real server rules, on the LOCAL test database. Emails are captured
 * (never sent); everything created here is removed afterwards.
 */
let payload: Payload
const run = `nt${Date.now().toString(36)}`
const PASSWORD = 'Banyan-square-5521-Qe'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[], suggestions: [] as number[] }
let admin: User
let category: number
type Sent = { to: string; subject: string; html: string }
const sent: Sent[] = []

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
async function makeResident(tag: string, extra: Record<string, unknown> = {}) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `nt-${tag}-${run}@test.local`, password: PASSWORD, name: `Notice ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en', ...extra } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r as Resident
}
async function complain(r: Resident) {
  const doc = await payload.create({
    collection: 'resident-submissions',
    data: { kind: 'complaint', category, title: `Broken hand pump ${run}`, description: 'The hand pump at the school has a private detail: 98450 00000.' } as never,
    overrideAccess: false,
    user: { ...r, collection: 'residents' } as never,
    context: { [RESIDENT_SERVICE_ACTION]: 'create' },
  })
  made.submissions.push(doc.id)
  return doc
}
const move = (id: number, status: string) => payload.update({ collection: 'resident-submissions', id, data: { status } as never, ...asUser(admin) })
const reply = (id: number) =>
  payload.create({ collection: 'submission-updates', data: { submission: id, type: 'reply', message: 'Secret reply text 4471' } as never, ...asUser(admin) })
const noticesOf = async (r: Resident) =>
  (await payload.find({ collection: 'notifications', where: { recipientResident: { equals: r.id } }, sort: 'createdAt', limit: 100, depth: 0, overrideAccess: true })).docs
const emailsTo = (r: Resident) => sent.filter((m) => m.to === r.email)
/** Email copies go out in the background, once the change is saved: wait for them to settle. */
const settle = () => new Promise((r) => setTimeout(r, 1500))

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await fillResidentServicesTexts(payload)
  vi.spyOn(payload, 'sendEmail').mockImplementation(async (m) => {
    sent.push(m as never)
    return undefined as never
  })
  const c = await payload.create({ collection: 'complaint-categories', locale: 'en', data: { name: `Pumps ${run}`, status: 'active', usedFor: ['complaint'] } as never })
  made.categories.push(c.id)
  category = c.id
  const u = await payload.create({
    collection: 'users',
    data: { email: `nt-sa-${run}@test.local`, password: PASSWORD, name: 'Notices Admin', role: 'super-admin', accountStatus: 'active' } as never,
  })
  made.users.push(u.id)
  admin = (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
})

beforeEach(() => {
  sent.length = 0
})

afterAll(async () => {
  await settle()
  vi.restoreAllMocks()
  const ids = made.submissions
  await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
  if (ids.length) {
    await payload.delete({ collection: 'submission-updates', where: { submission: { in: ids } }, overrideAccess: true }).catch(() => undefined)
    await payload.delete({ collection: 'resident-submissions', where: { id: { in: ids } }, overrideAccess: true }).catch(() => undefined)
  }
  for (const id of made.suggestions) await payload.delete({ collection: 'content-submissions', id }).catch(() => undefined)
  for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Email copies of notices (D11)', () => {
  it('only "information needed", "reply added" and "resolved" are emailed — each once, after it is saved', async () => {
    const me = await makeResident('main')
    const doc = await complain(me)
    await move(doc.id, 'under_review')
    await settle()
    expect(emailsTo(me), 'received and status change: website only').toHaveLength(0)

    await move(doc.id, 'needs_information')
    await vi.waitFor(() => expect(emailsTo(me)).toHaveLength(1), { timeout: 10_000 })
    await move(doc.id, 'under_review')
    await move(doc.id, 'in_progress')
    await reply(doc.id)
    await vi.waitFor(() => expect(emailsTo(me)).toHaveLength(2), { timeout: 10_000 })
    await move(doc.id, 'resolved')
    await vi.waitFor(() => expect(emailsTo(me)).toHaveLength(3), { timeout: 10_000 })
    await move(doc.id, 'closed')
    await settle()
    expect(emailsTo(me), 'closed: website only').toHaveLength(3)

    // Each email is the matching website notice: same title, a link to the submission, no private text.
    const reference = (await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0 })).reference!
    const notices = await noticesOf(me)
    for (const [i, title] of [`${reference}: more information needed`, `New reply to ${reference}`, `${reference} has been resolved`].entries()) {
      const email = emailsTo(me)[i]!
      expect(email.subject).toBe(title)
      expect(notices.map((n) => n.title)).toContain(title)
      expect(email.html).toContain(`/en/resident/submissions/${reference}`)
      expect(email.html).toContain('Hello Notice main,')
      expect(email.html).not.toContain('98450')
      expect(email.html).not.toContain('Secret reply text')
    }
  })

  it('a resident who switched email copies off still gets the website notice, but no email', async () => {
    const quiet = await makeResident('quiet', { emailUpdates: false })
    const doc = await complain(quiet)
    await move(doc.id, 'under_review')
    await move(doc.id, 'needs_information')
    await settle()
    await settle()
    expect((await noticesOf(quiet)).some((n) => n.title.endsWith('more information needed'))).toBe(true)
    expect(emailsTo(quiet)).toHaveLength(0)
  })

  it('a resident who switched the complaints topic off gets neither the notice nor the email', async () => {
    const off = await makeResident('off', { notificationPreferences: { complaint: false } })
    const doc = await complain(off)
    await move(doc.id, 'under_review')
    await move(doc.id, 'needs_information')
    await settle()
    await settle()
    expect(await noticesOf(off)).toHaveLength(0)
    expect(emailsTo(off)).toHaveLength(0)
  })

  it('emergency alerts are always delivered, whatever the topic choices', async () => {
    const r = await makeResident('emergency', { notificationPreferences: { emergency: false, announcement: false } })
    expect(await notifyResident(payload, r.id, { category: 'announcement', title: { en: 'Fair on Sunday' } })).toBeNull()
    expect(await notifyResident(payload, r.id, { category: 'emergency', title: { en: 'Flood warning' } })).toBeTypeOf('number')
  })

  it('no email for a notice whose change was undone (never saved)', async () => {
    const r = await makeResident('undone')
    const transactionID = await payload.db.beginTransaction()
    const req = { payload, transactionID } as never
    const notice = await notifyResident(payload, r.id, { category: 'complaint', title: { en: 'Never saved' }, link: '/en/resident/complaints' }, req)
    expect(notice).toBeTypeOf('number')
    const waiting = sendEmailCopy(payload, notice!)
    await payload.db.rollbackTransaction(transactionID!)
    expect(await waiting).toBe(false)
    expect(emailsTo(r)).toHaveLength(0)
  }, 20_000)

  it('no email to an account that is not active', async () => {
    const r = await makeResident('blocked')
    const notice = await notifyResident(payload, r.id, { category: 'complaint', title: { en: 'Blocked account' }, link: '/en/resident/complaints' })
    await payload.update({ collection: 'residents', id: r.id, data: { accountStatus: 'suspended' } as never, overrideAccess: true }).catch(async () =>
      payload.db.updateOne({ collection: 'residents', id: r.id, data: { accountStatus: 'suspended' }, returning: false }),
    )
    expect(await sendEmailCopy(payload, notice!)).toBe(false)
    expect(emailsTo(r)).toHaveLength(0)
  })
})

describe('Place suggestions', () => {
  const suggestion = async (extra: Record<string, unknown> = {}) => {
    const s = await payload.create({
      collection: 'content-submissions',
      data: { kind: 'new', section: 'temples', placeName: `Old well temple ${run}`, details: 'Near the lake.', submitterName: 'Ravi', contact: '98450 11111', status: 'new', ...extra } as never,
    })
    made.suggestions.push(s.id)
    return s
  }

  it('the review (status, notes) is recorded in the audit trail, without notes or contact details', async () => {
    const s = await suggestion()
    await payload.update({ collection: 'content-submissions', id: s.id, data: { status: 'in-review', adminNotes: 'Called Ravi on 98450 11111' } as never, ...asUser(admin) })
    await payload.update({ collection: 'content-submissions', id: s.id, data: { status: 'accepted' } as never, ...asUser(admin) })
    const log = await payload.find({
      collection: 'audit-log',
      where: { and: [{ action: { equals: 'suggestion.reviewed' } }, { recordId: { equals: s.id } }] },
      sort: 'createdAt',
      depth: 0,
      overrideAccess: true,
    })
    expect(log.docs).toHaveLength(2)
    expect(log.docs[0]).toMatchObject({ module: 'suggestions', actorType: 'user', actor: admin.id, recordTitle: `Old well temple ${run}` })
    expect(log.docs[0]!.changes).toMatchObject({ status: { from: 'new', to: 'in-review' } })
    expect(log.docs[1]!.changes).toMatchObject({ status: { from: 'in-review', to: 'accepted' } })
    const text = JSON.stringify(log.docs)
    expect(text).not.toContain('98450')
    expect(text).not.toContain('Called Ravi')
  })

  it('the resident link can never be set or changed through the API, only by the server', async () => {
    const r = await makeResident('owner')
    const s = await payload.create({
      collection: 'content-submissions',
      data: { kind: 'new', section: 'other', placeName: `API try ${run}`, details: 'Trying to link.', status: 'new', resident: r.id } as never,
      ...asUser(admin),
    })
    made.suggestions.push(s.id)
    expect((await payload.findByID({ collection: 'content-submissions', id: s.id, depth: 0 })).resident ?? null).toBeNull()
    const linked = await suggestion({ resident: r.id })
    const other = await makeResident('other')
    await payload.update({ collection: 'content-submissions', id: linked.id, data: { resident: other.id } as never, ...asUser(admin) })
    const after = await payload.findByID({ collection: 'content-submissions', id: linked.id, depth: 0 })
    expect(after.resident).toBe(r.id)
  })

  it('residents cannot read place suggestions through the API, even their own', async () => {
    const r = await makeResident('reader')
    const s = await suggestion({ resident: r.id })
    const found = await payload.find({ collection: 'content-submissions', where: { id: { equals: s.id } }, overrideAccess: false, user: { ...r, collection: 'residents' } as never }).catch(() => null)
    expect(found?.docs ?? []).toHaveLength(0)
  })
})
