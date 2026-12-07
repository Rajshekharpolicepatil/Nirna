import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

import { fillResidentServicesTexts } from '../helpers/residentServicesTexts'

/**
 * Phase 2, Stage 2.3 — Development Project Suggestions on the shared Resident Submissions
 * foundation: project details, the project workflow ("Being looked into", "Responded"), notices,
 * who may see and change them, and what stays internal. LOCAL test database; all removed after.
 */
let payload: Payload
const run = `ps${Date.now().toString(36)}`
const PASSWORD = 'Tamarind-well-6634-Qe'
const made = { users: [] as number[], residents: [] as number[], submissions: [] as number[], categories: [] as number[] }

let projectStaff: User
let projectEditOnly: User
let projectAssigned: User
let complaintStaff: User
let superAdmin: User
let alice: Resident
let bob: Resident
let kannada: Resident
let complaintCat: number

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
    data: { email: `ps-${tag}-${run}@test.local`, password: PASSWORD, name: `Projects ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function makeResident(tag: string, extra: Record<string, unknown> = {}) {
  const r = await payload.create({
    collection: 'residents',
    data: { email: `ps-res-${tag}-${run}@test.local`, password: PASSWORD, name: `Resident ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en', ...extra } as never,
    disableVerificationEmail: true,
  })
  made.residents.push(r.id)
  return r
}
async function suggest(r: Resident, extra: Record<string, unknown> = {}) {
  const doc = await payload.create({
    collection: 'resident-submissions',
    data: {
      kind: 'project_suggestion',
      projectName: 'Drain on the school road',
      projectPlace: 'Near the primary school',
      issueType: 'delay',
      title: `Drain work stopped ${run}`,
      description: 'Work stopped two months ago and the road floods when it rains.',
      ...extra,
    } as never,
    ...asResident(r, 'create'),
  })
  made.submissions.push(doc.id)
  return doc
}
const raw = (id: number) => payload.findByID({ collection: 'resident-submissions', id, depth: 0 })
const move = (who: User, id: number, data: Record<string, unknown>) =>
  payload.update({ collection: 'resident-submissions', id, data: data as never, ...asUser(who) })
const add = (who: User, id: number, type: string, message: string) =>
  payload.create({ collection: 'submission-updates', data: { submission: id, type, message } as never, ...asUser(who) })
const titles = async (r: Resident, ref: string) =>
  (
    await payload.find({ collection: 'notifications', where: { recipientResident: { equals: r.id } }, sort: 'createdAt', limit: 100, depth: 0, overrideAccess: true })
  ).docs
    .filter((n) => n.title.includes(ref))
    .map((n) => n.title)

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  await fillResidentServicesTexts(payload)
  const c = await payload.create({ collection: 'complaint-categories', locale: 'kn', data: { name: `Roads ${run}`, status: 'active', usedFor: ['complaint'] } as never })
  made.categories.push(c.id)
  complaintCat = c.id
  superAdmin = await makeUser('sa', 'super-admin')
  projectStaff = await makeUser('full', 'staff', { permissions: [grant('project-suggestions', 'all', 'view', 'edit', 'publish')] })
  projectEditOnly = await makeUser('edit', 'staff', { permissions: [grant('project-suggestions', 'all', 'view', 'edit')] })
  projectAssigned = await makeUser('assigned', 'staff', { permissions: [grant('project-suggestions', 'assigned', 'view', 'edit')] })
  complaintStaff = await makeUser('complaints', 'staff', { permissions: [grant('complaints', 'all', 'view', 'edit', 'publish')] })
  alice = await makeResident('alice')
  bob = await makeResident('bob')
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

describe('Sending a project suggestion', () => {
  it('stores the project in words, owned by the signed-in resident, with a PS reference and no category', async () => {
    const doc = await suggest(alice, { resident: bob.id, category: complaintCat })
    const stored = await raw(doc.id)
    expect(stored).toMatchObject({
      kind: 'project_suggestion',
      resident: alice.id,
      projectName: 'Drain on the school road',
      projectPlace: 'Near the primary school',
      issueType: 'delay',
      status: 'submitted',
      category: null,
    })
    expect(stored.reference).toMatch(/^PS-\d{4}-\d{6}$/)
  })

  it('needs a project name and a valid "what is it about"; text rules apply', async () => {
    await expect(suggest(alice, { projectName: '' }), 'no project').rejects.toThrow(/project/i)
    await expect(suggest(alice, { issueType: undefined }), 'no issue type').rejects.toThrow()
    await expect(suggest(alice, { issueType: 'complaint' }), 'unknown issue type').rejects.toThrow()
    await expect(suggest(alice, { projectName: '=cmd|calc' }), 'formula in project').rejects.toThrow()
    await expect(suggest(alice, { title: '+SUM(1)' }), 'formula in title').rejects.toThrow()
  })

  it('cannot be sent without the website action, by a suspended resident, or by staff', async () => {
    const data = { kind: 'project_suggestion', projectName: 'New well', issueType: 'suggestion', title: 'Dig a new well', description: 'The old one is dry in summer.' }
    await expect(payload.create({ collection: 'resident-submissions', data: data as never, ...asResident(alice) })).rejects.toThrow()
    await expect(payload.create({ collection: 'resident-submissions', data: data as never, ...asResident({ ...alice, accountStatus: 'suspended' }, 'create') })).rejects.toThrow()
    await expect(
      payload.create({ collection: 'resident-submissions', data: data as never, ...asUser(projectStaff), context: { [RESIDENT_SERVICE_ACTION]: 'create' } }),
    ).rejects.toThrow()
  })
})

describe('The project workflow', () => {
  it('Submitted → Under review → Being looked into → Needs information → resident answers → Being looked into → Responded → Closed, with notices', async () => {
    const doc = await suggest(alice)
    const ref = (await raw(doc.id)).reference!
    await move(projectStaff, doc.id, { status: 'under_review' })
    await move(projectStaff, doc.id, { status: 'in_progress' })
    await move(projectStaff, doc.id, { status: 'needs_information' })
    await payload.create({
      collection: 'submission-updates',
      data: { submission: doc.id, type: 'resident_message', message: 'The contractor left in September.' } as never,
      ...asResident(alice, 'reply'),
    })
    expect((await raw(doc.id)).status).toBe('under_review')
    await move(projectStaff, doc.id, { status: 'in_progress' })
    await add(projectStaff, doc.id, 'reply', 'The engineer will visit on Monday.')
    await move(projectStaff, doc.id, { status: 'resolved' })
    await move(projectStaff, doc.id, { status: 'closed' })
    expect(await titles(alice, ref)).toEqual([
      `We received ${ref}`,
      `${ref}: Under review`,
      `${ref}: Being looked into`,
      `${ref}: more information needed`,
      `${ref}: Under review`,
      `${ref}: Being looked into`,
      `New reply to ${ref}`,
      `The Panchayat answered ${ref}`,
      `${ref} is closed`,
    ])
  })

  it('project suggestions are never assigned, never reopened, and closed is final', async () => {
    const doc = await suggest(alice)
    await move(projectStaff, doc.id, { status: 'under_review' })
    await expect(move(projectStaff, doc.id, { status: 'assigned', assignedDepartment: null }), 'assigned').rejects.toThrow(/not allowed/i)
    await add(projectStaff, doc.id, 'reply', 'Thank you for the idea.')
    await move(projectStaff, doc.id, { status: 'resolved' })
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'under_review' } as never, ...asResident(alice, 'reopen', { reason: 'Again' }) }),
      'reopen',
    ).rejects.toThrow(/not allowed/i)
    await move(projectStaff, doc.id, { status: 'closed' })
    await expect(move(superAdmin, doc.id, { status: 'in_progress' }), 'after closed').rejects.toThrow(/not allowed/i)
  })

  it('a Kannada-speaking resident reads "being looked into" in Kannada', async () => {
    const doc = await suggest(kannada)
    const ref = (await raw(doc.id)).reference!
    await move(projectStaff, doc.id, { status: 'under_review' })
    await move(projectStaff, doc.id, { status: 'in_progress' })
    expect(await titles(kannada, ref)).toContain(`${ref}: ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ`)
  })

  it('the resident can withdraw while it is being looked into, not after it is answered', async () => {
    const doc = await suggest(alice)
    await move(projectStaff, doc.id, { status: 'under_review' })
    await move(projectStaff, doc.id, { status: 'in_progress' })
    await payload.update({ collection: 'resident-submissions', id: doc.id, data: { status: 'withdrawn' } as never, ...asResident(alice, 'withdraw') })
    expect((await raw(doc.id)).status).toBe('withdrawn')
    const answered = await suggest(alice)
    await move(projectStaff, answered.id, { status: 'under_review' })
    await add(projectStaff, answered.id, 'reply', 'Noted.')
    await move(projectStaff, answered.id, { status: 'resolved' })
    await expect(
      payload.update({ collection: 'resident-submissions', id: answered.id, data: { status: 'withdrawn' } as never, ...asResident(alice, 'withdraw') }),
    ).rejects.toThrow(/not allowed/i)
  })
})

describe('Who may see and change project suggestions', () => {
  it('only the Project suggestions module: complaint staff see none; Edit-only cannot answer or resolve', async () => {
    const doc = await suggest(alice)
    const seenBy = async (who: User) =>
      (await payload.find({ collection: 'resident-submissions', where: { id: { equals: doc.id } }, depth: 0, ...asUser(who) }).catch(() => ({ docs: [] }))).docs
    expect(await seenBy(projectStaff)).toHaveLength(1)
    expect(await seenBy(complaintStaff)).toHaveLength(0)
    await expect(move(complaintStaff, doc.id, { status: 'under_review' }), 'complaint staff').rejects.toThrow()
    await move(projectEditOnly, doc.id, { status: 'under_review' })
    await expect(add(projectEditOnly, doc.id, 'reply', 'x'), 'reply needs Publish').rejects.toThrow()
    await add(projectEditOnly, doc.id, 'internal_note', 'Ask the engineer')
    await add(projectStaff, doc.id, 'reply', 'We will check.')
    await expect(move(projectEditOnly, doc.id, { status: 'resolved' }), 'resolve needs Publish').rejects.toThrow()
  })

  it('"Assigned records only" sees only what the Super Admin assigned to them', async () => {
    const mine = await suggest(alice)
    const other = await suggest(alice)
    await move(superAdmin, mine.id, { assignedTo: projectAssigned.id })
    const ids = (await payload.find({ collection: 'resident-submissions', limit: 500, depth: 0, ...asUser(projectAssigned) })).docs.map((d) => d.id)
    expect(ids).toContain(mine.id)
    expect(ids).not.toContain(other.id)
  })

  it('residents: own only; the project details and their words are fixed; internal details never reach them', async () => {
    const doc = await suggest(alice)
    await move(superAdmin, doc.id, { status: 'under_review', assignedTo: projectStaff.id, assignedDepartment: null })
    await add(projectStaff, doc.id, 'internal_note', 'Contractor dispute — do not share')
    await expect(payload.findByID({ collection: 'resident-submissions', id: doc.id, ...asResident(bob) })).rejects.toThrow()
    const own = await payload.findByID({ collection: 'resident-submissions', id: doc.id, depth: 0, ...asResident(alice) })
    for (const field of ['assignedTo', 'assignedDepartment', 'priority', 'overdue', 'senderHash', 'reopenCount']) expect(own, field).not.toHaveProperty(field)
    const history = await payload.find({ collection: 'submission-updates', where: { submission: { equals: doc.id } }, depth: 0, ...asResident(alice) })
    expect(JSON.stringify(history.docs)).not.toContain('Contractor dispute')
    await move(superAdmin, doc.id, { projectName: 'Changed by admin', issueType: 'quality' })
    expect(await raw(doc.id)).toMatchObject({ projectName: 'Drain on the school road', issueType: 'delay' })
    await expect(
      payload.update({ collection: 'resident-submissions', id: doc.id, data: { projectName: 'Changed by me' } as never, ...asResident(alice) }),
    ).rejects.toThrow()
  })
})
