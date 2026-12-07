import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { projectReference } from '@/lib/development/projects'
import type { Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 3, Stage 3.2 — Development projects through the real server rules (Local API with each
 * person's access, as REST applies): permissions and scope, statuses, money, private documents,
 * progress updates, linked resident suggestions. LOCAL test database; everything removed after.
 */
let payload: Payload
const run = `dp${Date.now().toString(36)}`
const PASSWORD = 'Banyan-ridge-6621-Wq'
const made = { categories: [] as number[], users: [] as number[], residents: [] as number[], projects: [] as number[], departments: [] as number[], years: [] as number[], sources: [] as number[], documents: [] as number[], updates: [] as number[], submissions: [] as number[] }
let deptA: number
let deptB: number
/** A small but well-formed PDF (Payload checks the header, the cross-reference table and the end marker). */
const PDF = (() => {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>']
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj ${o} endobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
})()

const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const asResident = (r: Resident) => ({ overrideAccess: false as const, user: { ...r, collection: 'residents' } as never })
const PUBLIC = { overrideAccess: false as const, user: null }
const grant = (scope: string, ...actions: string[]) => ({
  module: 'development-projects',
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})
async function makeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `dp-${tag}-${run}@test.local`, password: PASSWORD, name: `Dev ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function project(by: User | null, data: Record<string, unknown> = {}, draft = true) {
  const doc = await payload.create({
    collection: 'development-projects',
    locale: 'en',
    data: { title: `Road ${run} ${made.projects.length}`, category: 'roads', ...data } as never,
    draft,
    ...(by ? asUser(by) : { overrideAccess: true }),
  })
  made.projects.push(doc.id)
  return doc
}
// Published in English (these test projects have an English title only).
const publish = (id: number, extra: Record<string, unknown> = {}) =>
  payload.update({ collection: 'development-projects', id, locale: 'en', data: { _status: 'published', ...extra } as never, overrideAccess: true })
async function doc(projectId: number, extra: Record<string, unknown> = {}, by?: User) {
  const d = await payload.create({
    collection: 'documents',
    locale: 'en',
    data: { title: `Sanction ${run}`, kind: 'sanction', project: projectId, ...extra } as never,
    file: { data: PDF, mimetype: 'application/pdf', name: `doc-${run}-${made.documents.length}.pdf`, size: PDF.length },
    ...(by ? asUser(by) : { overrideAccess: true }),
  })
  made.documents.push(d.id)
  return d
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  const dept = async (name: string) => {
    const d = await payload.create({ collection: 'departments', locale: 'kn', data: { name: `${name} ${run}`, type: 'panchayat', status: 'active' } as never })
    made.departments.push(d.id)
    return d.id
  }
  deptA = await dept('Works')
  deptB = await dept('Water')
})

afterAll(async () => {
  vi.restoreAllMocks()
  const del = async (collection: never, ids: number[]) => {
    for (const id of ids) await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined)
  }
  await payload.delete({ collection: 'notifications', where: { recipientResident: { in: made.residents } }, overrideAccess: true }).catch(() => undefined)
  await del('documents' as never, made.documents)
  await payload.delete({ collection: 'project-updates', where: { project: { in: made.projects } }, overrideAccess: true }).catch(() => undefined)
  await del('development-projects' as never, made.projects)
  if (made.submissions.length) {
    await payload.delete({ collection: 'submission-updates', where: { submission: { in: made.submissions } }, overrideAccess: true }).catch(() => undefined)
    await del('resident-submissions' as never, made.submissions)
  }
  await del('complaint-categories' as never, made.categories)
  await del('funding-sources' as never, made.sources)
  await del('financial-years' as never, made.years)
  await del('users' as never, made.users)
  await del('departments' as never, made.departments)
  await del('residents' as never, made.residents)
})

describe('who may do what', () => {
  it('staff with Create draft projects but cannot publish; Publish-holders can; others cannot touch them', async () => {
    const creator = await makeUser('creator', 'staff', { permissions: [grant('all', 'view', 'create', 'edit')] })
    const publisher = await makeUser('publisher', 'staff', { permissions: [grant('all', 'view', 'edit', 'publish')] })
    const p = await project(creator)
    expect(p._status).toBe('draft')
    await expect(payload.update({ collection: 'development-projects', id: p.id, locale: 'en', data: { _status: 'published' } as never, ...asUser(creator) })).rejects.toThrow(/permission to publish/)
    const live = await payload.update({ collection: 'development-projects', id: p.id, locale: 'en', data: { _status: 'published' } as never, ...asUser(publisher) })
    expect(live._status).toBe('published')

    const newsOnly = await makeUser('news', 'staff', { permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: false }] })
    const reporter = await makeUser('reporter', 'reporter', { coverageLocation: 'nirna' })
    const resident = (await payload.create({ collection: 'residents', data: { email: `dp-res-${run}@test.local`, password: PASSWORD, name: 'Dev Resident', accountStatus: 'active', _verified: true } as never, disableVerificationEmail: true })) as Resident
    made.residents.push(resident.id)
    for (const [who, opts] of [['staff without the module', asUser(newsOnly)], ['reporter', asUser(reporter)], ['resident', asResident(resident)], ['public', PUBLIC]] as const) {
      await expect(payload.create({ collection: 'development-projects', data: { title: 'x', category: 'roads' } as never, ...opts }), who).rejects.toThrow()
      await expect(payload.update({ collection: 'development-projects', id: p.id, data: { title: 'changed' } as never, ...opts }), who).rejects.toThrow()
    }
  })

  it('the public sees published projects only, and never the internal fields', async () => {
    const draft = await project(null)
    const assignee = await makeUser('assignee', 'staff', { permissions: [grant('assigned', 'view', 'edit')] })
    const live = await project(null, { agencyContact: 'Mr Ravi 98450 22222', internalNotes: 'Check invoice', assignedTo: [assignee.id] })
    await publish(live.id)
    const seen = await payload.find({ collection: 'development-projects', where: { id: { in: [draft.id, live.id] } }, ...PUBLIC })
    expect(seen.docs.map((d) => d.id)).toEqual([live.id])
    const one = seen.docs[0] as unknown as Record<string, unknown>
    for (const field of ['agencyContact', 'internalNotes', 'linkedSuggestions', 'assignedTo']) expect(one[field], field).toBeUndefined()
    expect(JSON.stringify(one)).not.toContain('98450')
    expect(one.reference).toBe(projectReference(live.id, live.createdAt))
  })

  it("department scope: staff see and change only their own department's projects", async () => {
    const worksStaff = await makeUser('works', 'staff', { department: deptA, permissions: [grant('department', 'view', 'edit')] })
    const mine = await project(null, { assignedDepartment: deptA })
    const other = await project(null, { assignedDepartment: deptB })
    const seen = await payload.find({ collection: 'development-projects', where: { id: { in: [mine.id, other.id] } }, draft: true, ...asUser(worksStaff) })
    expect(seen.docs.map((d) => d.id)).toEqual([mine.id])
    await payload.update({ collection: 'development-projects', id: mine.id, locale: 'en', data: { title: `Mine ${run}` } as never, draft: true, ...asUser(worksStaff) })
    await expect(payload.update({ collection: 'development-projects', id: other.id, locale: 'en', data: { title: 'nope' } as never, draft: true, ...asUser(worksStaff) })).rejects.toThrow()
  })
})

describe('project rules', () => {
  it('statuses move only along the allowed steps (staff); Completed needs a date and a completion report', async () => {
    const staff = await makeUser('mover', 'staff', { permissions: [grant('all', 'view', 'create', 'edit', 'publish')] })
    const p = await project(staff)
    const move = (status: string, extra: Record<string, unknown> = {}) =>
      payload.update({ collection: 'development-projects', id: p.id, locale: 'en', data: { status, ...extra } as never, draft: true, ...asUser(staff) })
    await expect(move('completed')).rejects.toThrow(/cannot move/)
    await move('approved')
    await expect(move('proposed')).rejects.toThrow(/cannot move/)
    await move('in_progress')
    await expect(move('completed')).rejects.toThrow(/completion date/)
    await expect(move('completed', { actualCompletionDate: new Date().toISOString() })).rejects.toThrow(/completion report/)
    await doc(p.id, { kind: 'completion_report' })
    const done = await move('completed', { actualCompletionDate: new Date().toISOString() })
    expect(done).toMatchObject({ status: 'completed', progressPercent: 100 })
    await expect(move('in_progress')).rejects.toThrow(/cannot move/) // final
  })

  it('money is typed in rupees and kept exactly as whole paise', async () => {
    const p = await project(null, { estimatedCost: 1250000.5, approvedBudget: 1200000 })
    const raw = await payload.findByID({ collection: 'development-projects', id: p.id, draft: true, depth: 0, overrideAccess: true })
    expect(raw).toMatchObject({ estimatedCostPaise: 125000050, approvedBudgetPaise: 120000000, estimatedCost: 1250000.5, approvedBudget: 1200000 })
    await expect(project(null, { estimatedCost: 10.555 })).rejects.toThrow()
  })

  it('financial years: "2026-27" style only, dates set from it; Super Admin only', async () => {
    const y = await payload.create({ collection: 'financial-years', data: { label: `20${String(made.years.length + 70)}-${String(made.years.length + 71)}` } as never, overrideAccess: true })
    made.years.push(y.id)
    expect(y.startDate).toMatch(/-04-01T/)
    await expect(payload.create({ collection: 'financial-years', data: { label: '2026-28' } as never, overrideAccess: true })).rejects.toThrow()
    const staff = await makeUser('fy', 'staff', { permissions: [grant('all', 'view', 'create', 'edit', 'publish', 'delete')] })
    await expect(payload.create({ collection: 'financial-years', data: { label: '2090-91' } as never, ...asUser(staff) })).rejects.toThrow()
    await expect(payload.create({ collection: 'funding-sources', data: { name: 'x', type: 'state' } as never, ...asUser(staff) })).rejects.toThrow()
  })
})

describe('documents and progress updates', () => {
  it('a document is public only when marked Public AND its project is published; internal ones never', async () => {
    const p = await project(null)
    const pub = await doc(p.id, { visibility: 'public' })
    const internal = await doc(p.id, { visibility: 'internal', title: `Estimate ${run}` })
    const visible = async () => (await payload.find({ collection: 'documents', where: { project: { equals: p.id } }, ...PUBLIC })).docs.map((d) => d.id)
    expect(await visible()).toEqual([])
    await publish(p.id)
    expect(await visible()).toEqual([pub.id])
    expect(await visible()).not.toContain(internal.id)
    // The file itself is served only through Payload's checked route, never a public blob link.
    expect(pub.url).toContain('/api/documents/file/')
    expect(pub.url).not.toMatch(/blob\.vercel-storage\.com/)
  })

  it('staff cannot attach documents or updates to projects outside their scope', async () => {
    const worksStaff = await makeUser('docs', 'staff', { department: deptA, permissions: [grant('department', 'view', 'create', 'edit')] })
    const other = await project(null, { assignedDepartment: deptB })
    await expect(doc(other.id, {}, worksStaff)).rejects.toThrow(/projects you work on/)
    await expect(
      payload.create({ collection: 'project-updates', data: { project: other.id, title: 'x', date: new Date().toISOString() } as never, ...asUser(worksStaff) }),
    ).rejects.toThrow(/projects you work on/)
  })

  it('public progress updates of a published project are visible; internal ones are not', async () => {
    const p = await project(null)
    await publish(p.id)
    const mk = async (visibility: string) => {
      const u = await payload.create({ collection: 'project-updates', locale: 'en', data: { project: p.id, title: `${visibility} ${run}`, date: new Date().toISOString(), visibility } as never, overrideAccess: true })
      made.updates.push(u.id)
      return u.id
    }
    const pub = await mk('public')
    await mk('internal')
    const seen = await payload.find({ collection: 'project-updates', where: { project: { equals: p.id } }, ...PUBLIC })
    expect(seen.docs.map((d) => d.id)).toEqual([pub])
  })
})

describe('resident project suggestions (D10)', () => {
  it('only project suggestions can be linked; the resident gets one notice when the published project is approved', async () => {
    const r = (await payload.create({ collection: 'residents', data: { email: `dp-sugg-${run}@test.local`, password: PASSWORD, name: 'Suggester', accountStatus: 'active', _verified: true, preferredLanguage: 'en' } as never, disableVerificationEmail: true })) as Resident
    made.residents.push(r.id)
    const sugg = await payload.create({
      collection: 'resident-submissions',
      data: { kind: 'project_suggestion', projectName: 'Lane paving', issueType: 'suggestion', title: 'Pave the lane', description: 'The lane floods every monsoon.' } as never,
      ...asResident(r),
      context: { [RESIDENT_SERVICE_ACTION]: 'create' },
    })
    made.submissions.push(sugg.id)
    const c = await payload.create({ collection: 'complaint-categories', locale: 'en', data: { name: `Cat ${run}`, status: 'active', usedFor: ['complaint'] } as never })
    made.categories.push(c.id) // removed after the submissions that use it (afterAll)
    const complaint = await payload.create({
      collection: 'resident-submissions',
      data: { kind: 'complaint', category: c.id, title: 'Broken light', description: 'Dark at night near the well.' } as never,
      ...asResident(r),
      context: { [RESIDENT_SERVICE_ACTION]: 'create' },
    })
    made.submissions.push(complaint.id)
    await expect(project(null, { linkedSuggestions: [complaint.id] })).rejects.toThrow(/Only resident project suggestions/)

    const p = await project(null, { title: `Lane paving ${run}`, linkedSuggestions: [sugg.id] })
    await publish(p.id, { status: 'approved' })
    await publish(p.id, { summary: 'Saved again' }) // no second notice
    const notes = await payload.find({ collection: 'notifications', where: { recipientResident: { equals: r.id } }, overrideAccess: true })
    // (The resident also has Phase 2's "we received your suggestion" notice on the same topic.)
    const projectNotes = notes.docs.filter((n) => n.link?.includes('/development/projects/'))
    expect(projectNotes).toHaveLength(1)
    expect(projectNotes[0]!.title).toContain(`Lane paving ${run}`)
    expect(projectNotes[0]!.link).toBe(`/en/development/projects/${projectReference(p.id, p.createdAt)}`)
  })
})
