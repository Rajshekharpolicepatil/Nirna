import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { RESIDENT_SERVICE_ACTION, type ResidentServiceAction } from '@/access/submissions'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 2, Stage 2.1 — the Resident Submissions foundation, exercised as each kind of person (the
 * Local API with `overrideAccess: false`, the same rules REST applies). The website's actions are
 * simulated by the context flag they set. LOCAL test database; everything created is removed.
 */
let payload: Payload
const run = `rs${Date.now().toString(36)}`
const PASSWORD = 'Neem-courtyard-5521-Zp'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[], departments: [] as number[] }

let superAdmin: User
let fullStaff: User
let editOnlyStaff: User
let feedbackOnlyStaff: User
let assignedStaff: User
let deptStaff: User
let deptlessStaff: User
let noGrantStaff: User
let reporter: User
let alice: Resident
let bob: Resident
let complaintCat: number
let feedbackCat: number
let roadsDept: number
let waterDept: number

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const asResident = (r: Resident, action?: ResidentServiceAction, extra: Record<string, unknown> = {}) => ({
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
    data: { email: `rs-${tag}-${run}@test.local`, password: PASSWORD, name: `Submission ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}

async function makeResident(tag: string) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `rs-res-${tag}-${run}@test.local`, password: PASSWORD, name: `Resident ${tag}`, accountStatus: 'active', _verified: true } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r
}

/** What the website's "send" action does. */
async function send(r: Resident, data: Record<string, unknown>) {
  const doc = await payload.create({
    collection: 'resident-submissions',
    data: { title: `Street light broken ${run}`, description: 'The light near the school has not worked for a week.', ...data } as never,
    ...asResident(r, 'create'),
  })
  made.submissions.push(doc.id)
  return doc
}
const complaint = (r: Resident, extra: Record<string, unknown> = {}) => send(r, { kind: 'complaint', category: complaintCat, ...extra })

/** Staff (or the Super Admin) moving a submission. */
const move = (who: User, id: number, data: Record<string, unknown>) =>
  payload.update({ collection: 'resident-submissions', id, data: data as never, ...asUser(who) })
const reply = (who: User, id: number, message = 'We have sent a team.', type = 'reply') =>
  payload.create({ collection: 'submission-updates', data: { submission: id, type, message } as never, ...asUser(who) })
const raw = (id: number) => payload.findByID({ collection: 'resident-submissions', id, depth: 0 })

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const dept = async (name: string) => {
    const d = await payload.create({ collection: 'departments', locale: 'kn', data: { name: `${name} ${run}`, type: 'panchayat', status: 'active' } as never })
    made.departments.push(d.id)
    return d.id
  }
  roadsDept = await dept('Roads')
  waterDept = await dept('Water')
  const cat = async (name: string, usedFor: string[]) => {
    const c = await payload.create({ collection: 'complaint-categories', locale: 'kn', data: { name: `${name} ${run}`, status: 'active', usedFor } as never })
    made.categories.push(c.id)
    return c.id
  }
  complaintCat = await cat('Street lights', ['complaint'])
  feedbackCat = await cat('Panchayat office', ['feedback'])

  superAdmin = await makeUser('sa', 'super-admin')
  fullStaff = await makeUser('full', 'staff', { permissions: [grant('complaints', 'all', 'view', 'edit', 'publish'), grant('feedback', 'all', 'view', 'edit', 'publish')] })
  editOnlyStaff = await makeUser('edit', 'staff', { permissions: [grant('complaints', 'all', 'view', 'edit')] })
  feedbackOnlyStaff = await makeUser('fbonly', 'staff', { permissions: [grant('feedback', 'all', 'view')] })
  assignedStaff = await makeUser('assigned', 'staff', { permissions: [grant('complaints', 'assigned', 'view', 'edit')] })
  deptStaff = await makeUser('dept', 'staff', { department: roadsDept, permissions: [grant('complaints', 'department', 'view')] })
  deptlessStaff = await makeUser('nodept', 'staff', { permissions: [grant('complaints', 'department', 'view')] })
  noGrantStaff = await makeUser('none', 'staff')
  reporter = await makeUser('rep', 'reporter', { coverageLocation: 'nirna' })
  alice = await makeResident('alice')
  bob = await makeResident('bob')
})

afterAll(async () => {
  const del = async (collection: 'submission-updates' | 'resident-submissions', where: object) =>
    payload.delete({ collection, where: where as never, overrideAccess: true }).catch(() => undefined)
  await del('submission-updates', { submission: { in: made.submissions } })
  await del('resident-submissions', { id: { in: made.submissions } })
  for (const id of made.categories) await payload.delete({ collection: 'complaint-categories', id }).catch(() => undefined)
  for (const id of made.departments) await payload.delete({ collection: 'departments', id }).catch(() => undefined)
  for (const id of made.users) await payload.delete({ collection: 'users', id }).catch(() => undefined)
  for (const id of made.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
})

describe('Sending: only an active resident, only through the website, always as themselves', () => {
  it('the owner is the signed-in resident even when another ID is sent; server fields start clean', async () => {
    const doc = await complaint(alice, { resident: bob.id, status: 'resolved', priority: 'urgent', assignedTo: fullStaff.id, overdue: true })
    const stored = await raw(doc.id)
    expect(stored.resident).toBe(alice.id)
    expect(stored).toMatchObject({ status: 'submitted', priority: 'normal', overdue: false, kind: 'complaint' })
    expect(stored.assignedTo ?? null).toBeNull()
    expect(stored.reference).toMatch(/^CP-\d{4}-\d{6}$/)
  })

  it('refused without the website action, for suspended or deleted residents, for staff, the Super Admin and the public', async () => {
    const data = { kind: 'complaint', category: complaintCat, title: 'A title here', description: 'Some description text.' }
    const attempt = (opts: object) => payload.create({ collection: 'resident-submissions', data: data as never, ...opts })
    await expect(attempt(asResident(alice)), 'direct API').rejects.toThrow()
    await expect(attempt(asResident({ ...alice, accountStatus: 'suspended' }, 'create')), 'suspended').rejects.toThrow()
    await expect(attempt(asResident({ ...alice, accountStatus: 'deleted' }, 'create')), 'deleted').rejects.toThrow()
    await expect(attempt({ ...asUser(fullStaff), context: { [RESIDENT_SERVICE_ACTION]: 'create' } }), 'staff').rejects.toThrow()
    await expect(attempt({ ...asUser(superAdmin), context: { [RESIDENT_SERVICE_ACTION]: 'create' } }), 'super admin').rejects.toThrow()
    await expect(attempt({ overrideAccess: false, user: null, context: { [RESIDENT_SERVICE_ACTION]: 'create' } }), 'public').rejects.toThrow()
  })

  it('checks each service’s required details, the category list and text rules', async () => {
    await expect(send(alice, { kind: 'project_suggestion', issueType: 'delay' }), 'no project').rejects.toThrow(/project/i)
    await expect(send(alice, { kind: 'complaint' }), 'no category').rejects.toThrow(/category/i)
    await expect(send(alice, { kind: 'panchayat_feedback', category: complaintCat }), 'complaint-only category').rejects.toThrow(/category/i)
    await expect(complaint(alice, { title: '=HYPERLINK("x")' }), 'formula').rejects.toThrow()
    await expect(complaint(alice, { title: 'Hi' }), 'too short').rejects.toThrow()
    const feedback = await send(alice, { kind: 'panchayat_feedback', category: feedbackCat })
    expect((await raw(feedback.id)).reference).toMatch(/^FB-/)
    const project = await send(alice, { kind: 'project_suggestion', projectName: 'New drain on Main Road', issueType: 'delay', category: complaintCat })
    expect(await raw(project.id)).toMatchObject({ projectName: 'New drain on Main Road', category: null })
  })
})

describe('Residents see and touch only their own records', () => {
  it('another resident’s record is invisible, even by ID; internal fields never reach the owner', async () => {
    const doc = await complaint(alice)
    await move(fullStaff, doc.id, { status: 'under_review' })
    await move(superAdmin, doc.id, { assignedDepartment: roadsDept, assignedTo: fullStaff.id, priority: 'high', responseDueAt: new Date().toISOString() })
    await expect(payload.findByID({ collection: 'resident-submissions', id: doc.id, ...asResident(bob) })).rejects.toThrow()
    expect((await payload.find({ collection: 'resident-submissions', where: { id: { equals: doc.id } }, ...asResident(bob) })).docs).toHaveLength(0)
    const own = await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0, ...asResident(alice) })
    for (const field of ['assignedDepartment', 'assignedTo', 'priority', 'responseDueAt', 'resolutionDueAt', 'overdue', 'reopenCount', 'senderHash']) {
      expect(own, field).not.toHaveProperty(field)
    }
    await expect(payload.find({ collection: 'resident-submissions', overrideAccess: false, user: null })).rejects.toThrow()
  })

  it('no direct changes: the resident’s words are fixed for everyone; withdrawing needs the website action', async () => {
    const doc = await complaint(alice)
    await expect(payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'withdrawn' } as never, ...asResident(alice) })).rejects.toThrow()
    await expect(payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'withdrawn' } as never, ...asResident(bob, 'withdraw') })).rejects.toThrow()
    await move(superAdmin, doc.id, { title: 'Changed by admin title', description: 'Changed by the admin text.' })
    expect(await raw(doc.id)).toMatchObject({ title: `Street light broken ${run}` })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'withdrawn' } as never, ...asResident(alice, 'withdraw', { reason: 'Fixed by neighbours' }) })
    expect(await raw(doc.id)).toMatchObject({ status: 'withdrawn' })
    expect((await raw(doc.id)).closedAt).toBeTruthy()
  })
})

describe('Status changes follow the approved workflow', () => {
  it('a complaint from Submitted to Closed, with its conditions', async () => {
    const doc = await complaint(alice)
    await expect(move(fullStaff, doc.id, { status: 'resolved' }), 'skipping steps').rejects.toThrow(/not allowed/i)
    await move(fullStaff, doc.id, { status: 'under_review' })
    await expect(move(fullStaff, doc.id, { status: 'assigned' }), 'assign without anyone').rejects.toThrow(/assign/i)
    await move(fullStaff, doc.id, { status: 'assigned', assignedDepartment: roadsDept })
    await move(fullStaff, doc.id, { status: 'in_progress' })
    await expect(move(fullStaff, doc.id, { status: 'resolved' }), 'resolve without a reply').rejects.toThrow(/reply/i)
    await reply(fullStaff, doc.id)
    expect((await raw(doc.id)).lastResponseAt).toBeTruthy()
    await move(fullStaff, doc.id, { status: 'resolved' })
    expect((await raw(doc.id)).resolvedAt).toBeTruthy()
    // The resident rates once, through the website.
    // Staff cannot rate: Payload drops a field the caller may not change, so nothing is stored.
    await move(fullStaff, doc.id, { rating: 5, outcome: 'fully' })
    expect(await raw(doc.id)).toMatchObject({ rating: null, outcome: null })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { rating: 4, outcome: 'partially', ratingComment: 'Mostly fixed' } as never, ...asResident(alice, 'rate') })
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { rating: 5, outcome: 'fully' } as never, ...asResident(alice, 'rate') }),
      'rating twice',
    ).rejects.toThrow()
    await move(fullStaff, doc.id, { status: 'closed' })
    expect(await raw(doc.id)).toMatchObject({ status: 'closed', rating: 4, outcome: 'partially' })
    await expect(move(superAdmin, doc.id, { status: 'under_review' }), 'closed is final').rejects.toThrow(/not allowed/i)
  })

  it('Edit-only staff do the working steps but cannot resolve, reject or reply', async () => {
    const doc = await complaint(alice)
    await move(editOnlyStaff, doc.id, { status: 'under_review' })
    await move(editOnlyStaff, doc.id, { status: 'in_progress' })
    await expect(reply(editOnlyStaff, doc.id), 'reply needs Publish').rejects.toThrow()
    await expect(reply(editOnlyStaff, doc.id, 'Checked the site', 'internal_note')).resolves.toBeTruthy()
    await reply(fullStaff, doc.id)
    await expect(move(editOnlyStaff, doc.id, { status: 'resolved' }), 'resolve needs Publish').rejects.toThrow()
  })

  it('rejecting needs a listed reason ("other" needs an explanation); negative opinion is not one', async () => {
    const doc = await send(alice, { kind: 'panchayat_feedback', category: feedbackCat, title: 'Office is always closed', description: 'Very poor service at the office counter.' })
    await expect(move(fullStaff, doc.id, { status: 'rejected' })).rejects.toThrow(/reject/i)
    await expect(move(fullStaff, doc.id, { status: 'rejected', rejectionReason: 'other' })).rejects.toThrow(/explain/i)
    await expect(move(fullStaff, doc.id, { status: 'rejected', rejectionReason: 'negative' })).rejects.toThrow()
    await move(fullStaff, doc.id, { status: 'rejected', rejectionReason: 'duplicate' })
    expect(await raw(doc.id)).toMatchObject({ status: 'rejected', rejectionReason: 'duplicate' })
  })

  it('needs information: only the owner answers, and the answer sends it back for review', async () => {
    const doc = await complaint(alice)
    const answer = (r: Resident) =>
      payload.create({ collection: 'submission-updates', data: { submission: doc.id, type: 'resident_message', message: 'It is the pole near house 12.' } as never, ...asResident(r, 'reply') })
    await expect(answer(alice), 'not waiting for information').rejects.toThrow()
    await move(fullStaff, doc.id, { status: 'under_review' })
    await move(fullStaff, doc.id, { status: 'needs_information' })
    await expect(answer(bob), 'someone else').rejects.toThrow()
    await answer(alice)
    expect((await raw(doc.id)).status).toBe('under_review')
  })

  it('reopening: only from Resolved, with a reason, within the limits; earlier history is kept', async () => {
    const doc = await complaint(alice)
    for (const status of ['under_review', 'in_progress']) await move(fullStaff, doc.id, { status })
    await reply(fullStaff, doc.id)
    await move(fullStaff, doc.id, { status: 'resolved' })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { rating: 2, outcome: 'not' } as never, ...asResident(alice, 'rate') })
    const reopen = (reason?: string) =>
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asResident(alice, 'reopen', reason ? { reason } : {}) })
    await expect(reopen(), 'no reason').rejects.toThrow(/reason/i)
    await reopen('The light is off again')
    const after = await raw(doc.id)
    expect(after).toMatchObject({ status: 'under_review', reopenCount: 1, rating: null, outcome: null })
    const history = await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, limit: 50, depth: 0 })
    expect(history.docs.map((d) => d.type)).toEqual(expect.arrayContaining(['status_change', 'reply', 'rating', 'reopen']))
    expect(history.docs.find((d) => d.type === 'reopen')?.message).toBe('The light is off again')
    // Withdrawal is allowed while open, never after Resolved.
    await move(fullStaff, doc.id, { status: 'in_progress' })
    await reply(fullStaff, doc.id, 'Fixed again')
    await move(fullStaff, doc.id, { status: 'resolved' })
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'withdrawn' } as never, ...asResident(alice, 'withdraw') }),
    ).rejects.toThrow(/not allowed/i)
  })

  it('reopening stops after the maximum set by the Super Admin', async () => {
    const before = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
    await payload.updateGlobal({ slug: 'site-settings', data: { residentServices: { reopenWithinDays: 30, maxReopens: 0 } } as never })
    try {
      const doc = await complaint(alice)
      for (const status of ['under_review', 'in_progress']) await move(fullStaff, doc.id, { status })
      await reply(fullStaff, doc.id)
      await move(fullStaff, doc.id, { status: 'resolved' })
      await expect(
        payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asResident(alice, 'reopen', { reason: 'Again' }) }),
      ).rejects.toThrow(/cannot be reopened/i)
    } finally {
      await payload.updateGlobal({ slug: 'site-settings', data: { residentServices: before.residentServices } as never })
    }
  })
})

describe('Staff see only what their module and scope allow', () => {
  it('no grant, reporters: nothing; a feedback grant: feedback only', async () => {
    const c = await complaint(alice)
    const f = await send(alice, { kind: 'panchayat_feedback', category: feedbackCat })
    for (const who of [noGrantStaff, reporter]) {
      const seen = await payload.find({ collection: 'resident-submissions', ...asUser(who) }).catch(() => ({ docs: [] as { id: number }[] }))
      expect(seen.docs.map((d) => d.id)).not.toContain(c.id)
    }
    const ids = (await payload.find({ collection: 'resident-submissions', limit: 500, depth: 0, ...asUser(feedbackOnlyStaff) })).docs.map((d) => d.id)
    expect(ids).toContain(f.id)
    expect(ids).not.toContain(c.id)
  })

  it('"Assigned records only" and "My department\'s records"', async () => {
    const mine = await complaint(alice)
    const roads = await complaint(alice)
    const water = await complaint(alice)
    await move(superAdmin, mine.id, { assignedTo: assignedStaff.id })
    // Staff cannot name a person (they cannot see the staff list); the value is not stored.
    await move(fullStaff, roads.id, { assignedTo: fullStaff.id })
    expect((await raw(roads.id)).assignedTo ?? null).toBeNull()
    await move(fullStaff, roads.id, { assignedDepartment: roadsDept })
    await move(fullStaff, water.id, { assignedDepartment: waterDept })
    const seen = async (who: User) =>
      (await payload.find({ collection: 'resident-submissions', limit: 500, depth: 0, ...asUser(who) }).catch(() => ({ docs: [] as { id: number }[] }))).docs.map((d) => d.id)
    const assigned = await seen(assignedStaff)
    expect(assigned).toContain(mine.id)
    expect(assigned).not.toContain(roads.id)
    const dept = await seen(deptStaff)
    expect(dept).toContain(roads.id)
    expect(dept).not.toContain(water.id)
    expect(dept).not.toContain(mine.id)
    expect(await seen(deptlessStaff)).toEqual([])
    // Outside their scope they cannot change it or add to its history either.
    await expect(move(assignedStaff, roads.id, { status: 'under_review' })).rejects.toThrow()
    await expect(reply(assignedStaff, roads.id, 'note', 'internal_note')).rejects.toThrow()
  })

  it('the department scope can only be granted for Resident Services modules', async () => {
    const err = (await makeUser('baddept', 'staff', { permissions: [grant('events', 'department', 'view')] }).catch((e: unknown) => e)) as {
      data?: { errors?: { message: string }[] }
    }
    expect(err.data?.errors?.[0]?.message).toMatch(/department/i)
  })
})

describe('History: residents see only what is meant for them; nobody rewrites it', () => {
  it('internal notes and assignments stay internal; staff names never reach residents', async () => {
    const doc = await complaint(alice)
    await move(fullStaff, doc.id, { status: 'under_review' })
    await move(fullStaff, doc.id, { assignedDepartment: roadsDept })
    await reply(fullStaff, doc.id, 'Private: the contractor is slow', 'internal_note')
    await reply(fullStaff, doc.id, 'We are on it')
    const seen = await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, depth: 0, ...asResident(alice) })
    const types = seen.docs.map((d) => d.type)
    expect(types).toEqual(expect.arrayContaining(['status_change', 'reply']))
    expect(types).not.toContain('internal_note')
    expect(types).not.toContain('assignment')
    expect(JSON.stringify(seen.docs)).not.toContain('contractor')
    for (const d of seen.docs) {
      expect(d).not.toHaveProperty('authorLabel')
      expect(d).not.toHaveProperty('authorUser')
    }
    expect((await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, ...asResident(bob) })).docs).toHaveLength(0)
  })

  it('people cannot write system entries; nobody edits an entry; residents cannot post notes or replies', async () => {
    const doc = await complaint(alice)
    await expect(reply(fullStaff, doc.id, 'fake', 'status_change')).rejects.toThrow()
    for (const type of ['internal_note', 'reply']) {
      await expect(
        payload.create({ collection: 'submission-updates', data: { submission: doc.id, type, message: 'x' } as never, ...asResident(alice, 'reply') }),
        type,
      ).rejects.toThrow()
    }
    const entry = await reply(fullStaff, doc.id, 'Original reply')
    await expect(
      payload.update({ collection: 'submission-updates', id: entry.id, data: { message: 'Rewritten' } as never, ...asUser(superAdmin) }),
    ).rejects.toThrow()
  })
})

describe('Audit', () => {
  it('records sending, status changes and replies by reference, with the real actor and no private text', async () => {
    const doc = await complaint(alice, { title: `Secret title ${run}`, description: 'Private details about my neighbour.' })
    await move(fullStaff, doc.id, { status: 'under_review' })
    await reply(fullStaff, doc.id, 'Private reply text')
    const ref = (await raw(doc.id)).reference
    const entries = await payload.find({
      collection: 'audit-log',
      where: { and: [{ targetCollection: { equals: 'resident-submissions' } }, { recordId: { equals: doc.id } }] },
      limit: 20,
      depth: 0,
    })
    expect(entries.docs.map((e) => e.action)).toEqual(expect.arrayContaining(['submission.created', 'submission.status_changed', 'submission.replied']))
    expect(entries.docs.every((e) => e.recordTitle === ref && e.module === 'complaints')).toBe(true)
    expect(entries.docs.find((e) => e.action === 'submission.created')).toMatchObject({ actorType: 'resident', actorResident: alice.id })
    expect(entries.docs.find((e) => e.action === 'submission.replied')).toMatchObject({ actorType: 'user', actor: fullStaff.id })
    const text = JSON.stringify(entries.docs)
    for (const secret of ['Secret title', 'neighbour', 'Private reply']) expect(text, secret).not.toContain(secret)
  })
})

describe('Complaint Categories', () => {
  it('new categories are for complaints unless chosen otherwise', async () => {
    const c = await payload.create({ collection: 'complaint-categories', locale: 'kn', data: { name: `Default ${run}`, status: 'active' } as never })
    made.categories.push(c.id)
    expect(c.usedFor).toEqual(['complaint'])
  })
})
