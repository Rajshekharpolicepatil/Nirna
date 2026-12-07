import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { runComplaintChecks } from '@/lib/residentServices/daily'
import { canMove, isReopen, SUBMISSION_STATUSES, type SubmissionStatus } from '@/lib/residentServices/workflow'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

import { fillResidentServicesTexts } from '../helpers/residentServicesTexts'

/**
 * Phase 2, Stage 2.4 — Complaint Management, through the real server rules (Local API with each
 * person's access, as REST applies): every status change, routing and department permissions,
 * deadlines and the daily overdue check, reopening limits, ratings, history and privacy.
 * LOCAL test database; everything created here is removed afterwards.
 */
let payload: Payload
const run = `cp${Date.now().toString(36)}`
const PASSWORD = 'Peepal-junction-7720-Lx'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[], departments: [] as number[] }

let superAdmin: User
let fullStaff: User
let viewOnly: User
let waterStaff: User
let roadsStaff: User
let alice: Resident
let bob: Resident
let waterDept: number
let roadsDept: number
let waterCat: number
let noDeadlineCat: number

const DAY = 86_400_000
const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const asResident = (r: Resident, action?: string, extra: Record<string, unknown> = {}) => ({
  overrideAccess: false as const,
  user: { ...r, collection: 'residents' } as never,
  context: { ...(action ? { [RESIDENT_SERVICE_ACTION]: action } : {}), ...extra },
})
const grant = (module: string, scope: string, ...actions: string[]) => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})
async function makeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `cp-${tag}-${run}@test.local`, password: PASSWORD, name: `Complaints ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function makeResident(tag: string) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `cp-res-${tag}-${run}@test.local`, password: PASSWORD, name: `Resident ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r
}
async function complain(r: Resident, category = waterCat) {
  const doc = await payload.create({
    collection: 'resident-submissions',
    data: { kind: 'complaint', category, title: `No water in ward 3 ${run}`, description: 'The tap near the temple has been dry for four days.' } as never,
    ...asResident(r, 'create'),
  })
  made.submissions.push(doc.id)
  return doc
}
const raw = (id: number) => payload.findByID({ collection: 'resident-submissions', id, depth: 0 })
/** Put a complaint straight into a state (test set-up only; bypasses the rules on purpose). */
const force = (id: number, data: Record<string, unknown>) =>
  payload.db.updateOne({ collection: 'resident-submissions', id, data, returning: false })
const move = (who: User, id: number, data: Record<string, unknown>) =>
  payload.update({ collection: 'resident-submissions', id, data: data as never, ...asUser(who) })
const reply = (who: User, id: number, message = 'A team is on the way.') =>
  payload.create({ collection: 'submission-updates', data: { submission: id, type: 'reply', message } as never, ...asUser(who) })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await fillResidentServicesTexts(payload)
  const dept = async (name: string) => {
    const d = await payload.create({ collection: 'departments', locale: 'kn', data: { name: `${name} ${run}`, type: 'panchayat', status: 'active' } as never })
    made.departments.push(d.id)
    return d.id
  }
  waterDept = await dept('Water')
  roadsDept = await dept('Roads')
  const cat = async (name: string, extra: Record<string, unknown>) => {
    const c = await payload.create({ collection: 'complaint-categories', locale: 'kn', data: { name: `${name} ${run}`, status: 'active', usedFor: ['complaint'], ...extra } as never })
    made.categories.push(c.id)
    return c.id
  }
  waterCat = await cat('Water supply', { department: waterDept, respondWithinDays: 2, resolveWithinDays: 7 })
  noDeadlineCat = await cat('Other', {})
  superAdmin = await makeUser('sa', 'super-admin')
  fullStaff = await makeUser('full', 'staff', { permissions: [grant('complaints', 'all', 'view', 'edit', 'publish')] })
  viewOnly = await makeUser('view', 'staff', { permissions: [grant('complaints', 'all', 'view')] })
  waterStaff = await makeUser('water', 'staff', { department: waterDept, permissions: [grant('complaints', 'department', 'view', 'edit', 'publish')] })
  roadsStaff = await makeUser('roads', 'staff', { department: roadsDept, permissions: [grant('complaints', 'department', 'view', 'edit', 'publish')] })
  alice = await makeResident('alice')
  bob = await makeResident('bob')
})

afterAll(async () => {
  vi.restoreAllMocks()
  const ids = made.submissions
  await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
  await payload.delete({ collection: 'submission-updates', where: { submission: { in: ids } }, overrideAccess: true }).catch(() => undefined)
  await payload.delete({ collection: 'resident-submissions', where: { id: { in: ids } }, overrideAccess: true }).catch(() => undefined)
  for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.departments) await payload.delete({ collection: 'departments', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Every complaint status change, allowed and forbidden, through the server rules', () => {
  const STATUSES = SUBMISSION_STATUSES.map((s) => s.value)
  // The resident's action for each move they may make.
  const residentAction = (from: SubmissionStatus, to: SubmissionStatus) =>
    to === 'withdrawn' ? 'withdraw' : isReopen('complaint', from, to) ? 'reopen' : 'reply'

  for (const from of STATUSES) {
    it(`from "${from}": staff and resident may make exactly the approved moves`, async () => {
      for (const to of STATUSES.filter((s) => s !== from)) {
        for (const actor of ['staff', 'resident'] as const) {
          const doc = await complain(alice)
          // Conditions met, so only the transition table decides: a reply exists, it was resolved just now.
          await force(doc.id, { status: from, lastResponseAt: new Date().toISOString(), resolvedAt: new Date().toISOString(), reopenCount: 0 })
          const data: Record<string, unknown> = { status: to }
          if (to === 'assigned') data.assignedDepartment = waterDept
          if (to === 'rejected') data.rejectionReason = 'duplicate'
          const attempt =
            actor === 'staff'
              ? move(fullStaff, doc.id, data)
              : payload.update({
                  collection: 'resident-submissions',
                  id: doc.id,
                  data: data as never,
                  ...asResident(alice, residentAction(from, to), { reason: 'Still broken after the visit' }),
                })
          const allowed = canMove('complaint', from, to, actor)
          const label = `${from} → ${to} by ${actor}`
          if (allowed) await expect(attempt, label).resolves.toBeTruthy()
          else await expect(attempt, label).rejects.toThrow()
          expect((await raw(doc.id)).status, label).toBe(allowed ? to : from)
        }
      }
    }, 120_000)
  }
})

describe('Routing, departments and deadlines', () => {
  it('the category sends it to its department and starts its deadlines; no settings, no deadlines', async () => {
    const before = Date.now()
    const doc = await complain(alice)
    const c = await raw(doc.id)
    expect(c.assignedDepartment).toBe(waterDept)
    expect(c.status).toBe('submitted')
    const respondBy = new Date(c.responseDueAt!).getTime()
    const resolveBy = new Date(c.resolutionDueAt!).getTime()
    expect(respondBy - before).toBeGreaterThanOrEqual(2 * DAY - 1000)
    expect(respondBy - before).toBeLessThan(2 * DAY + 60_000)
    expect(resolveBy - before).toBeGreaterThanOrEqual(7 * DAY - 1000)
    const plain = await raw((await complain(alice, noDeadlineCat)).id)
    expect(plain).toMatchObject({ responseDueAt: null, resolutionDueAt: null, assignedDepartment: null })
  })

  it('department staff see and handle only their department; moving it to another department hands it over', async () => {
    const doc = await complain(alice)
    const sees = async (who: User) =>
      (await payload.find({ collection: 'resident-submissions', where: { id: { equals: doc.id } }, depth: 0, ...asUser(who) }).catch(() => ({ docs: [] }))).docs.length
    expect(await sees(waterStaff)).toBe(1)
    expect(await sees(roadsStaff)).toBe(0)
    await expect(move(roadsStaff, doc.id, { status: 'under_review' })).rejects.toThrow()
    await move(waterStaff, doc.id, { status: 'under_review' })
    await move(waterStaff, doc.id, { assignedDepartment: roadsDept, status: 'assigned' })
    expect(await sees(waterStaff)).toBe(0)
    expect(await sees(roadsStaff)).toBe(1)
    expect((await raw(doc.id)).status).toBe('assigned')
  })

  it('priority and deadlines: staff with Edit change them (audited); view-only staff and residents cannot', async () => {
    const doc = await complain(alice)
    const due = new Date(Date.now() + 20 * DAY).toISOString()
    await move(fullStaff, doc.id, { priority: 'urgent', resolutionDueAt: due })
    expect(await raw(doc.id)).toMatchObject({ priority: 'urgent', resolutionDueAt: due })
    await expect(move(viewOnly, doc.id, { priority: 'low' })).rejects.toThrow()
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { priority: 'low' } as never, ...asResident(alice, 'withdraw') }).catch(() => undefined)
    expect((await raw(doc.id)).priority).toBe('urgent')
    const audit = await payload.find({
      collection: 'audit-log',
      where: { and: [{ recordId: { equals: doc.id } }, { action: { equals: 'submission.updated' } }] },
      depth: 0,
    })
    expect(audit.docs[0]?.changes).toMatchObject({ priority: { to: 'urgent' } })
  })

  it('assignment is told to the resident as a status; the staff member’s name is not', async () => {
    const doc = await complain(alice)
    await move(fullStaff, doc.id, { status: 'under_review' })
    await move(superAdmin, doc.id, { status: 'assigned', assignedTo: fullStaff.id })
    const ref = (await raw(doc.id)).reference!
    const notes = await payload.find({ collection: 'notifications', where: { recipientResident: { equals: alice.id } }, limit: 200, depth: 0, overrideAccess: true })
    const mine = notes.docs.filter((n) => n.title.includes(ref)).map((n) => n.title)
    expect(mine).toContain(`${ref}: Assigned`)
    expect(JSON.stringify(mine)).not.toContain('Complaints full')
  })
})

describe('Daily overdue check and office summary', () => {
  it('flags late complaints once, audits them by reference, emails the office once, and clears the flag when resolved', async () => {
    const previous = process.env.EMAIL_NOTIFY_TO
    process.env.EMAIL_NOTIFY_TO = 'office@test.local'
    const sent: { subject: string; html: string }[] = []
    const spy = vi.spyOn(payload, 'sendEmail').mockImplementation(async (m) => {
      sent.push(m as never)
      return undefined as never
    })
    try {
      const late = await complain(alice)
      const waiting = await complain(alice)
      const onTime = await complain(alice)
      const yesterday = new Date(Date.now() - DAY).toISOString()
      await force(late.id, { responseDueAt: yesterday })
      await force(waiting.id, { status: 'needs_information', responseDueAt: yesterday })
      const lateRef = (await raw(late.id)).reference!

      const first = await runComplaintChecks(payload)
      expect(first.flagged).toBeGreaterThanOrEqual(1)
      expect(await raw(late.id)).toMatchObject({ overdue: true })
      expect((await raw(waiting.id)).overdue).toBe(false) // waiting for the resident
      expect((await raw(onTime.id)).overdue).toBe(false)
      const mail = sent.find((m) => m.subject.includes('overdue'))
      expect(mail?.html).toContain(lateRef)
      expect(mail?.html).not.toContain('dry for four days') // no resident text in the email
      const audit = await payload.find({ collection: 'audit-log', where: { and: [{ recordId: { equals: late.id } }, { action: { equals: 'submission.overdue_flagged' } }] }, depth: 0 })
      expect(audit.docs).toHaveLength(1)
      expect(audit.docs[0]).toMatchObject({ recordTitle: lateRef, actorType: 'system' })

      // Running again changes nothing and sends nothing new for it.
      sent.length = 0
      await runComplaintChecks(payload)
      expect(sent.some((m) => m.html.includes(lateRef))).toBe(false)

      // Resolving clears it at once.
      for (const status of ['under_review', 'in_progress']) await move(fullStaff, late.id, { status })
      await reply(fullStaff, late.id)
      await move(fullStaff, late.id, { status: 'resolved' })
      expect((await raw(late.id)).overdue).toBe(false)
    } finally {
      spy.mockRestore()
      if (previous === undefined) delete process.env.EMAIL_NOTIFY_TO
      else process.env.EMAIL_NOTIFY_TO = previous
    }
  })

  it('a reply meets the response deadline: the flag is cleared at the next check', async () => {
    const doc = await complain(alice)
    await force(doc.id, { responseDueAt: new Date(Date.now() - DAY).toISOString(), resolutionDueAt: new Date(Date.now() + 5 * DAY).toISOString() })
    await runComplaintChecks(payload)
    expect((await raw(doc.id)).overdue).toBe(true)
    await reply(fullStaff, doc.id)
    await runComplaintChecks(payload)
    expect((await raw(doc.id)).overdue).toBe(false)
  })

  it('closes resolved complaints once the reopen period has ended, with history and a notice', async () => {
    const old = await complain(alice)
    const recent = await complain(alice)
    for (const doc of [old, recent]) {
      for (const status of ['under_review', 'in_progress']) await move(fullStaff, doc.id, { status })
      await reply(fullStaff, doc.id)
      await move(fullStaff, doc.id, { status: 'resolved' })
    }
    await force(old.id, { resolvedAt: new Date(Date.now() - 31 * DAY).toISOString() })
    await runComplaintChecks(payload)
    expect((await raw(old.id)).status).toBe('closed')
    expect((await raw(recent.id)).status).toBe('resolved')
    const history = await payload.find({ collection: 'submission-updates', where: { submission: { equals: old.id } }, sort: '-createdAt', limit: 1, depth: 0 })
    expect(history.docs[0]).toMatchObject({ type: 'status_change', toStatus: 'closed' })
  })
})

describe('Reopening and ratings', () => {
  async function resolved(r: Resident) {
    const doc = await complain(r)
    for (const status of ['under_review', 'in_progress']) await move(fullStaff, doc.id, { status })
    await reply(fullStaff, doc.id)
    await move(fullStaff, doc.id, { status: 'resolved' })
    return doc
  }
  const reopen = (r: Resident, id: number, reason?: string) =>
    payload.update({ collection: 'resident-submissions', id, data: { status: 'under_review' } as never, ...asResident(r, 'reopen', reason ? { reason } : {}) })
  const rate = (r: Resident, id: number, data: Record<string, unknown>) =>
    payload.update({ collection: 'resident-submissions', id, data: data as never, ...asResident(r, 'rate') })

  it('reopen: owner only, with a reason, within the period, at most twice (default)', async () => {
    const doc = await resolved(alice)
    await expect(reopen(bob, doc.id, 'Not mine'), 'someone else').rejects.toThrow()
    await expect(reopen(alice, doc.id), 'no reason').rejects.toThrow(/reason/i)
    await reopen(alice, doc.id, 'Water stopped again')
    for (const status of ['in_progress']) await move(fullStaff, doc.id, { status })
    await reply(fullStaff, doc.id, 'Fixed the valve')
    await move(fullStaff, doc.id, { status: 'resolved' })
    await reopen(alice, doc.id, 'Stopped a third time')
    await move(fullStaff, doc.id, { status: 'in_progress' })
    await move(fullStaff, doc.id, { status: 'resolved' })
    await expect(reopen(alice, doc.id, 'Again'), 'third reopen').rejects.toThrow(/cannot be reopened/i)
    expect((await raw(doc.id)).reopenCount).toBe(2)
    const late = await resolved(alice)
    await force(late.id, { resolvedAt: new Date(Date.now() - 31 * DAY).toISOString() })
    await expect(reopen(alice, late.id, 'Too late'), 'period over').rejects.toThrow(/period/i)
  })

  it('ratings: only when resolved, once per resolution, 1–5 with an outcome; reopening clears it for a fresh rating', async () => {
    const open = await complain(alice)
    await expect(rate(alice, open.id, { rating: 5, outcome: 'fully' }), 'not resolved').rejects.toThrow()
    const doc = await resolved(alice)
    await expect(rate(alice, doc.id, { rating: 6, outcome: 'fully' }), 'out of range').rejects.toThrow()
    await expect(rate(alice, doc.id, { rating: 0, outcome: 'fully' }), 'zero').rejects.toThrow()
    await expect(rate(alice, doc.id, { rating: 4 }), 'no outcome').rejects.toThrow()
    await expect(rate(bob, doc.id, { rating: 1, outcome: 'not' }), 'someone else').rejects.toThrow()
    await rate(alice, doc.id, { rating: 2, outcome: 'partially', ratingComment: 'Only half the street' })
    await expect(rate(alice, doc.id, { rating: 5, outcome: 'fully' }), 'twice').rejects.toThrow()
    expect(await raw(doc.id)).toMatchObject({ rating: 2, outcome: 'partially' })
    await reopen(alice, doc.id, 'Other half still dark')
    expect(await raw(doc.id)).toMatchObject({ rating: null, outcome: null })
    await move(fullStaff, doc.id, { status: 'in_progress' })
    await move(fullStaff, doc.id, { status: 'resolved' })
    await rate(alice, doc.id, { rating: 5, outcome: 'fully' })
    expect(await raw(doc.id)).toMatchObject({ rating: 5, outcome: 'fully' })
  })
})

describe('Privacy and history', () => {
  it('residents never receive internal handling details or notes; history is append-only', async () => {
    const doc = await complain(alice)
    await move(fullStaff, doc.id, { status: 'under_review', priority: 'high' })
    await payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'internal_note', message: 'Neighbour dispute, handle carefully' } as never, ...asUser(fullStaff) })
    const own = await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0, ...asResident(alice) })
    for (const f of ['priority', 'assignedDepartment', 'assignedTo', 'responseDueAt', 'resolutionDueAt', 'overdue', 'reopenCount', 'senderHash']) {
      expect(own, f).not.toHaveProperty(f)
    }
    const history = await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, depth: 0, ...asResident(alice) })
    expect(JSON.stringify(history.docs)).not.toContain('Neighbour dispute')
    const entry = (await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, depth: 0, overrideAccess: true })).docs[0]
    await expect(payload.update({ collection: 'submission-updates', id: entry.id, data: { message: 'edited' } as never, ...asUser(superAdmin) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'submission-updates', id: entry.id, ...asUser(fullStaff) })).rejects.toThrow()
  })
})
