import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { getMeeting, resolutionsForProject } from '@/components/development/meetings'
import type { Meeting, Resident, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 3, Stage 3.4 — Gram Sabha and meetings through the real server rules (Local API with each
 * person's access, as REST applies): permissions and department scope, publishing the notice,
 * resident notices and topics, statuses, attendance as numbers, minutes approval (D9), resolutions
 * and their project links, meeting papers, audit. LOCAL test database; everything removed after.
 */
let payload: Payload
const run = `mt${Date.now().toString(36)}`
const PASSWORD = 'Jamun-lane-8812-Rt'
const made = { users: [] as number[], residents: [] as number[], meetings: [] as number[], resolutions: [] as number[], projects: [] as number[], documents: [] as number[], departments: [] as number[] }
let deptA: number
let deptB: number
let editor: User // Meetings: view, create, edit (no publish), all records
let publisher: User // Meetings: view, edit, publish, delete, all records
let listening: Resident
let quiet: Resident // switched the meeting topic off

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

const rich = (text: string) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] },
})
const asUser = (u: User) => ({ overrideAccess: false as const, user: { ...u, collection: 'users' } as never })
const PUBLIC = { overrideAccess: false as const, user: null }
const grant = (scope: string, ...actions: string[]) => ({
  module: 'meetings',
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})
const days = (n: number) => new Date(Date.now() + n * 24 * 3600_000).toISOString()
async function makeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `mt-${tag}-${run}@test.local`, password: PASSWORD, name: `Meetings ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function makeResident(tag: string, prefs: Record<string, boolean> = {}) {
  const r = (await payload.create({
    collection: 'residents',
    data: { email: `mt-${tag}-${run}@test.local`, password: PASSWORD, name: `Resident ${tag}`, accountStatus: 'active', _verified: true, preferredLanguage: 'en', notificationPreferences: prefs } as never,
    disableVerificationEmail: true,
  })) as Resident
  made.residents.push(r.id)
  return r
}
/** A draft meeting (by `by`, or with full rights). */
async function meeting(data: Record<string, unknown> = {}, by?: User) {
  const m = (await payload.create({
    collection: 'meetings',
    locale: 'en',
    draft: true,
    data: { title: `Gram Sabha ${run} ${made.meetings.length}`, type: 'gram_sabha', startsAt: days(10), venue: 'Panchayat hall', agenda: rich('1. Drinking water'), ...data } as never,
    ...(by ? asUser(by) : { overrideAccess: true }),
  })) as Meeting
  made.meetings.push(m.id)
  return m
}
const save = (id: number, data: Record<string, unknown>, by: User) =>
  payload.update({ collection: 'meetings', id, locale: 'en', data: { _status: 'published', ...data } as never, ...asUser(by) }) as Promise<Meeting>
/** A published meeting that has been held (dated in the past). */
async function heldMeeting(extra: Record<string, unknown> = {}) {
  const m = await meeting({ startsAt: days(-3) })
  await save(m.id, {}, publisher)
  return save(m.id, { status: 'held', ...extra }, publisher)
}
const noticesFor = async (residentId: number, meetingId: number) =>
  (await payload.find({ collection: 'notifications', where: { and: [{ recipientResident: { equals: residentId } }, { dedupeKey: { like: `meeting:${meetingId}:` } }] }, depth: 0, overrideAccess: true, limit: 50 })).docs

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
  editor = await makeUser('editor', 'staff', { permissions: [grant('all', 'view', 'create', 'edit')] })
  publisher = await makeUser('publisher', 'staff', { permissions: [grant('all', 'view', 'create', 'edit', 'publish', 'delete')] })
  listening = await makeResident('listening')
  quiet = await makeResident('quiet', { meeting: false })
})

afterAll(async () => {
  vi.restoreAllMocks()
  const del = async (collection: never, ids: number[]) => {
    for (const id of ids) await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined)
  }
  for (const id of made.meetings) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `meeting:${id}:` } }, overrideAccess: true }).catch(() => undefined)
  await del('documents' as never, made.documents)
  await del('meeting-resolutions' as never, made.resolutions)
  await del('meetings' as never, made.meetings)
  await del('development-projects' as never, made.projects)
  await del('users' as never, made.users)
  await del('residents' as never, made.residents)
  await del('departments' as never, made.departments)
})

describe('who may do what', () => {
  it('editors draft; only Publish-holders publish the notice; others cannot touch meetings', async () => {
    const m = await meeting({}, editor)
    expect(m._status).toBe('draft')
    await expect(save(m.id, {}, editor)).rejects.toThrow(/permission to publish/)
    expect((await save(m.id, {}, publisher))._status).toBe('published')

    const newsOnly = await makeUser('news', 'staff', { permissions: [{ module: 'news', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: false }] })
    for (const [who, opts] of [['staff without Meetings', asUser(newsOnly)], ['public', PUBLIC]] as const) {
      await expect(payload.create({ collection: 'meetings', data: { title: 'x', type: 'gram_sabha', startsAt: days(5), venue: 'x' } as never, ...opts }), who).rejects.toThrow()
      await expect(payload.update({ collection: 'meetings', id: m.id, data: { venue: 'changed' } as never, ...opts }), who).rejects.toThrow()
    }
  })

  it('department scope: staff see and change only their own department’s meetings', async () => {
    const own = await makeUser('deptA', 'staff', { department: deptA, permissions: [grant('department', 'view', 'edit')] })
    const a = await meeting({ assignedDepartment: deptA })
    const b = await meeting({ assignedDepartment: deptB })
    const seen = await payload.find({ collection: 'meetings', where: { id: { in: [a.id, b.id] } }, draft: true, ...asUser(own) })
    expect(seen.docs.map((d) => d.id)).toEqual([a.id])
    await expect(payload.update({ collection: 'meetings', id: b.id, draft: true, data: { venue: 'moved' } as never, ...asUser(own) })).rejects.toThrow()
  })

  it('the public sees published meetings only, and never internal fields', async () => {
    const draft = await meeting({ internalNotes: 'call the hall owner 98450 44444' })
    const live = await meeting({ internalNotes: 'secret' })
    await save(live.id, {}, publisher)
    const seen = await payload.find({ collection: 'meetings', where: { id: { in: [draft.id, live.id] } }, ...PUBLIC })
    expect(seen.docs.map((d) => d.id)).toEqual([live.id])
    const one = seen.docs[0] as unknown as Record<string, unknown>
    for (const field of ['internalNotes', 'assignedTo', 'noticeKey', 'minutesApprovedBy']) expect(one[field], field).toBeUndefined()
    expect(JSON.stringify(one)).not.toMatch(/secret|98450/)
  })
})

describe('notices to residents', () => {
  it('publishing tells residents once (topic respected); a re-save tells nobody again', async () => {
    const m = await meeting()
    await save(m.id, {}, publisher)
    expect(await noticesFor(listening.id, m.id)).toHaveLength(1)
    expect(await noticesFor(quiet.id, m.id)).toHaveLength(0)
    const [n] = await noticesFor(listening.id, m.id)
    expect(n).toMatchObject({ category: 'meeting', link: `/en/gram-sabha/${m.slug}` })
    expect(n!.title).toContain(`Gram Sabha ${run}`)
    await save(m.id, { venue: 'School ground' }, publisher)
    expect(await noticesFor(listening.id, m.id)).toHaveLength(1)
  })

  it('drafts notify nobody; postponing needs a reason and sends a notice; a new date and a cancellation too', async () => {
    const m = await meeting()
    expect(await noticesFor(listening.id, m.id)).toHaveLength(0)
    await save(m.id, {}, publisher)
    await expect(save(m.id, { status: 'postponed' }, publisher)).rejects.toThrow(/reason/)
    await save(m.id, { status: 'postponed', statusNote: 'Rain' }, publisher)
    await save(m.id, { status: 'scheduled', startsAt: days(20) }, publisher)
    await save(m.id, { status: 'cancelled', statusNote: 'Election code of conduct' }, publisher)
    const titles = (await noticesFor(listening.id, m.id)).map((n) => n.title)
    expect(titles).toHaveLength(4)
    expect(titles.join(' | ')).toMatch(/postponed/)
    expect(titles.join(' | ')).toMatch(/cancelled/)
    expect(await noticesFor(quiet.id, m.id)).toHaveLength(0)
  })

  it('publishing needs the agenda', async () => {
    const m = await meeting({ agenda: null })
    await expect(save(m.id, {}, publisher)).rejects.toThrow(/agenda/)
  })
})

describe('statuses, attendance and minutes', () => {
  it('a future meeting cannot be held; held and cancelled are final; attendance only once held, as numbers', async () => {
    const m = await meeting()
    await save(m.id, {}, publisher)
    await expect(save(m.id, { status: 'held' }, publisher)).rejects.toThrow(/after it has started/)
    await expect(save(m.id, { attendeesCount: 40 }, publisher)).rejects.toThrow(/once the meeting is held/)
    const h = await heldMeeting()
    await expect(save(h.id, { status: 'scheduled' }, publisher)).rejects.toThrow(/cannot move/)
    await expect(save(h.id, { membersPresent: 12, membersTotal: 10 }, publisher)).rejects.toThrow(/more than the total/)
    const counted = await save(h.id, { attendeesCount: 140, quorumRequired: 100, membersPresent: 9, membersTotal: 11 }, publisher)
    expect(counted.quorumMet).toBe(true)
  })

  it('minutes stay internal until approved; only Publish-holders approve or change approved minutes (D9)', async () => {
    const m = await heldMeeting()
    await save(m.id, { minutes: rich('Resolved to repair the tank'), minutesStatus: 'draft' }, publisher)
    const pub = async () => (await payload.findByID({ collection: 'meetings', id: m.id, locale: 'en', ...PUBLIC })) as unknown as Record<string, unknown>
    expect((await pub()).minutes).toBeUndefined()
    // The editor (Edit, no Publish) cannot approve; the publisher can.
    await expect(payload.update({ collection: 'meetings', id: m.id, locale: 'en', draft: true, data: { minutesStatus: 'approved' } as never, ...asUser(editor) })).rejects.toThrow(/Meetings → Publish/)
    await save(m.id, { minutesStatus: 'approved' }, publisher)
    expect(JSON.stringify((await pub()).minutes)).toContain('repair the tank')
    await expect(payload.update({ collection: 'meetings', id: m.id, locale: 'en', draft: true, data: { minutes: rich('Rewritten') } as never, ...asUser(editor) })).rejects.toThrow(/minutes are approved/)
    // Minutes only for held meetings; approval needs words.
    const future = await meeting()
    await expect(save(future.id, { minutes: rich('x'), minutesStatus: 'draft' }, publisher)).rejects.toThrow(/once the meeting is held/)
    const empty = await heldMeeting()
    await expect(save(empty.id, { minutesStatus: 'approved' }, publisher)).rejects.toThrow(/Write the minutes/)
  })
})

describe('resolutions, project links and papers', () => {
  it('resolutions only for held meetings; public once minutes are approved; shown on the projects they name', async () => {
    const proj = await payload.create({ collection: 'development-projects', locale: 'en', data: { title: `Tank ${run}`, category: 'water', _status: 'published' } as never, overrideAccess: true })
    const hidden = await payload.create({ collection: 'development-projects', locale: 'en', draft: true, data: { title: `Secret road ${run}`, category: 'roads' } as never, overrideAccess: true })
    made.projects.push(proj.id, hidden.id)
    const future = await meeting()
    await expect(payload.create({ collection: 'meeting-resolutions', locale: 'en', data: { meeting: future.id, title: 'x' } as never, ...asUser(editor) })).rejects.toThrow(/held/)

    const m = await heldMeeting({ minutes: rich('Minutes text'), minutesStatus: 'draft' })
    const r = await payload.create({
      collection: 'meeting-resolutions',
      locale: 'en',
      data: { meeting: m.id, number: '1/2026-27', title: `Repair the tank ${run}`, decision: 'passed', relatedProjects: [proj.id, hidden.id] } as never,
      ...asUser(editor),
    })
    made.resolutions.push(r.id)
    const publicCount = async () => (await payload.find({ collection: 'meeting-resolutions', where: { id: { equals: r.id } }, ...PUBLIC })).totalDocs
    expect(await publicCount()).toBe(0)
    expect(await resolutionsForProject(proj.id, 'en')).toHaveLength(0)

    await save(m.id, { minutesStatus: 'approved' }, publisher)
    expect(await publicCount()).toBe(1)
    const page = await getMeeting(m.slug, 'en')
    expect(page!.resolutions[0]!.projects.map((p) => p.title)).toEqual([`Tank ${run}`]) // the unpublished project is left out
    const onProject = await resolutionsForProject(proj.id, 'en')
    expect(onProject.map((x) => x.title)).toEqual([`Repair the tank ${run}`])
    expect(onProject[0]!.meeting!.slug).toBe(m.slug)

    // Locked once the minutes are approved (except for Publish-holders).
    await expect(payload.update({ collection: 'meeting-resolutions', id: r.id, locale: 'en', data: { title: 'Changed' } as never, ...asUser(editor) })).rejects.toThrow(/locked/)
    // A meeting with resolutions is not deleted (they would be left without a meeting).
    await expect(payload.delete({ collection: 'meetings', id: m.id, overrideAccess: true })).rejects.toThrow(/resolutions and documents first/)
  })

  it('meeting papers: public once the meeting is published; minutes papers only once approved', async () => {
    const m = await heldMeeting()
    const paper = async (kind: string) => {
      const d = await payload.create({
        collection: 'documents',
        locale: 'en',
        data: { title: `${kind} ${run}`, kind, visibility: 'public', meeting: m.id } as never,
        file: { data: PDF, mimetype: 'application/pdf', name: `mt-${run}-${kind}.pdf`, size: PDF.length },
        ...asUser(editor),
      })
      made.documents.push(d.id)
      return d.id
    }
    const notice = await paper('meeting_notice')
    const minutes = await paper('minutes')
    const visible = async () => (await payload.find({ collection: 'documents', where: { id: { in: [notice, minutes] } }, ...PUBLIC })).docs.map((d) => d.id)
    expect(await visible()).toEqual([notice])
    await save(m.id, { minutes: rich('Approved minutes'), minutesStatus: 'approved' }, publisher)
    expect((await visible()).sort()).toEqual([notice, minutes].sort())
    // Staff without Meetings cannot add papers to a meeting.
    const dpOnly = await makeUser('dp', 'staff', { permissions: [{ module: 'development-projects', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: false, delete: false }] })
    await expect(
      payload.create({
        collection: 'documents',
        locale: 'en',
        data: { title: 'x', kind: 'other', visibility: 'public', meeting: m.id } as never,
        file: { data: PDF, mimetype: 'application/pdf', name: `mt-${run}-x.pdf`, size: PDF.length },
        ...asUser(dpOnly),
      }),
    ).rejects.toThrow()
  })

  it('every step is in the audit trail', async () => {
    const m = await meeting()
    await save(m.id, {}, publisher)
    await save(m.id, { status: 'postponed', statusNote: 'Festival' }, publisher)
    const h = await heldMeeting({ minutes: rich('Text'), minutesStatus: 'approved' })
    const actions = async (id: number) =>
      (await payload.find({ collection: 'audit-log', where: { and: [{ targetCollection: { equals: 'meetings' } }, { recordId: { equals: String(id) } }] }, depth: 0, overrideAccess: true, limit: 50 })).docs.map((a) => a.action)
    expect(await actions(m.id)).toEqual(expect.arrayContaining(['meeting.scheduled', 'meeting.notice_published', 'meeting.postponed']))
    expect(await actions(h.id)).toEqual(expect.arrayContaining(['meeting.held', 'meeting.minutes_approved']))
  })
})
