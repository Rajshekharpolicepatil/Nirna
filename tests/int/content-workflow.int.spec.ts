import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { requestChanges, submitForReview } from '@/lib/content/review'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * User Management milestone, Stage U2 (owner's spec §4, §5; LOCAL database only): drafts that leave
 * the live page alone, Submit for review / Request changes, the Content Management index, and the
 * content Trash (staff move to Trash, only the Super Admin restores or deletes permanently).
 */
let payload: Payload
let admin: User
const run = `cw${Date.now().toString(36)}`
const ids = { users: [] as number[], places: [] as number[], projects: [] as number[], documents: [] as number[] }
const pw = (n: string | number) => `Fig-meadow-${[...String(n)].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 13) % 100000}-Rr!`
const as = (user: unknown) => ({ overrideAccess: false as const, user: { ...(user as object), collection: 'users' } as never })
const PUBLIC = { overrideAccess: false as const }
let n = 0

const PDF = (() => {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>']
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj ${o} endobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out)
})()

async function user(data: Record<string, unknown> = {}) {
  const k = ++n
  const u = await payload.create({
    collection: 'users',
    data: { email: `cw-${k}-${run}@test.local`, password: pw(`u${k}`), name: `Worker ${k}`, role: 'staff', accountStatus: 'active', ...data } as never,
  })
  ids.users.push(u.id)
  return (await payload.findByID({ collection: 'users', id: u.id, depth: 0 })) as User
}

const grant = (module: string, scope: string, ...actions: string[]) => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})

async function livePlace(tag: string) {
  const doc = await payload.create({
    collection: 'places',
    data: { name: `Live ${tag} ${run}`, slug: `cw-${tag}-${run}-${++n}`, category: 'temple', _status: 'published' } as never,
  })
  ids.places.push(doc.id)
  return doc
}

const indexRow = async (slug: string, id: number) =>
  (await payload.find({ collection: 'content-index', where: { key: { equals: `${slug}:${id}` } }, depth: 0 })).docs[0]

const audit = async (collection: string, id: number) =>
  (
    await payload.find({
      collection: 'audit-log',
      where: { and: [{ targetCollection: { equals: collection } }, { recordId: { equals: id } }] },
      sort: '-createdAt',
      depth: 0,
      limit: 50,
    })
  ).docs.map((d) => d.action)

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  admin = await user({ role: 'super-admin', name: 'CW Admin' })
})

afterAll(async () => {
  for (const id of ids.documents) await payload.delete({ collection: 'documents', id, trash: true }).catch(() => undefined)
  for (const id of ids.places) await payload.delete({ collection: 'places', id, trash: true }).catch(() => undefined)
  for (const id of ids.projects) await payload.delete({ collection: 'development-projects', id, trash: true }).catch(() => undefined)
  await payload.delete({ collection: 'notifications', where: { recipientUser: { in: ids.users } } }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Drafts and review (spec §4)', () => {
  it('a revision by someone without Publish leaves the live page unchanged until it is published', async () => {
    const place = await livePlace('rev')
    const editor = await user({ permissions: [grant('places', 'all', 'view', 'edit')] })
    await payload.update({ collection: 'places', id: place.id, data: { name: `Revised ${run}` } as never, draft: true, ...as(editor) })
    // Visitors still see the published version.
    const publicView = await payload.findByID({ collection: 'places', id: place.id, ...PUBLIC })
    expect(publicView.name).toBe(`Live rev ${run}`)
    // Publishing it themselves is refused.
    await expect(
      payload.update({ collection: 'places', id: place.id, data: { _status: 'published' } as never, ...as(editor) }),
    ).rejects.toThrow()
    expect(await indexRow('places', place.id)).toMatchObject({ state: 'draft', isLive: true })
  })

  it('Submit for review → Request changes → resubmit → Super Admin publishes; notices and audit entries along the way', async () => {
    const place = await livePlace('flow')
    const editor = await user({ permissions: [grant('places', 'all', 'view', 'edit')] })
    await payload.update({ collection: 'places', id: place.id, data: { name: `Flow edit ${run}` } as never, draft: true, ...as(editor) })

    const submitted = await submitForReview(payload, editor as never, 'places', place.id)
    expect(submitted.ok).toBe(true)
    expect(await indexRow('places', place.id)).toMatchObject({ state: 'pending', isLive: true, submittedBy: editor.id })
    // The Super Admin is told (in the admin, not by email).
    const adminNotice = await payload.find({ collection: 'notifications', where: { and: [{ recipientUser: { equals: admin.id } }, { category: { equals: 'content' } }] }, depth: 0 })
    expect(adminNotice.docs.some((d) => d.title.includes(`Flow edit ${run}`))).toBe(true)
    // Submitting twice is refused; the live page is untouched.
    expect((await submitForReview(payload, editor as never, 'places', place.id)).ok).toBe(false)
    expect((await payload.findByID({ collection: 'places', id: place.id, ...PUBLIC })).name).toBe(`Live flow ${run}`)

    // Only the Super Admin sends it back, with a note; the editor is told.
    expect((await requestChanges(payload, editor as never, 'places', place.id, 'No')).ok).toBe(false)
    expect((await requestChanges(payload, admin as never, 'places', place.id, '')).ok).toBe(false)
    const back = await requestChanges(payload, admin as never, 'places', place.id, 'Please add the timings.')
    expect(back.ok).toBe(true)
    expect(await indexRow('places', place.id)).toMatchObject({ state: 'changes-requested', reviewNote: 'Please add the timings.' })
    const editorNotice = await payload.find({ collection: 'notifications', where: { recipientUser: { equals: editor.id } }, depth: 0 })
    expect(editorNotice.docs[0]).toMatchObject({ category: 'content', message: 'Please add the timings.' })

    // Fix and resubmit; the Super Admin publishes: the review is settled and the page is live.
    await payload.update({ collection: 'places', id: place.id, data: { name: `Flow final ${run}` } as never, draft: true, ...as(editor) })
    expect((await submitForReview(payload, editor as never, 'places', place.id)).ok).toBe(true)
    await payload.update({ collection: 'places', id: place.id, data: { _status: 'published' } as never, ...as(admin) })
    expect((await payload.findByID({ collection: 'places', id: place.id, ...PUBLIC })).name).toBe(`Flow final ${run}`)
    expect(await indexRow('places', place.id)).toMatchObject({ state: 'published', isLive: true })
    const actions = await audit('places', place.id)
    expect(actions).toEqual(expect.arrayContaining(['content.submitted', 'content.changes_requested', 'record.published']))
  })

  it('submitting needs Edit or Create in that module and the record within your scope; review fields cannot be typed', async () => {
    const place = await livePlace('scope')
    const outsider = await user({ permissions: [grant('places', 'assigned', 'view', 'edit')] })
    expect((await submitForReview(payload, outsider as never, 'places', place.id)).ok).toBe(false)
    const viewer = await user({ permissions: [grant('places', 'all', 'view')] })
    expect((await submitForReview(payload, viewer as never, 'places', place.id)).ok).toBe(false)
    // Typing a review state directly is ignored (server-only fields).
    const editor = await user({ permissions: [grant('places', 'all', 'view', 'edit')] })
    await payload.update({ collection: 'places', id: place.id, data: { reviewStatus: 'pending' } as never, draft: true, ...as(editor) })
    expect(await indexRow('places', place.id)).not.toMatchObject({ state: 'pending' })
  })
})

describe('Content Trash (spec §5)', () => {
  it('staff with Delete move a record to the Trash: it disappears from the website; only the Super Admin restores or deletes it for good', async () => {
    const place = await livePlace('trash')
    const deleter = await user({ permissions: [grant('places', 'all', 'view', 'delete')] })
    await payload.update({ collection: 'places', id: place.id, data: { deletedAt: new Date().toISOString() } as never, ...as(deleter) })
    // Gone from the website (and from normal admin lists).
    expect((await payload.find({ collection: 'places', where: { id: { equals: place.id } }, ...PUBLIC })).totalDocs).toBe(0)
    expect(await indexRow('places', place.id)).toMatchObject({ state: 'trashed', isLive: false })
    // Staff can neither restore nor delete permanently.
    await expect(
      payload.update({ collection: 'places', id: place.id, data: { deletedAt: null } as never, trash: true, ...as(deleter) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'places', id: place.id, trash: true, ...as(deleter) })).rejects.toThrow()
    // The Super Admin restores it…
    await payload.update({ collection: 'places', id: place.id, data: { deletedAt: null } as never, trash: true, ...as(admin) })
    expect((await payload.find({ collection: 'places', where: { id: { equals: place.id } }, ...PUBLIC })).totalDocs).toBe(1)
    // …or deletes it permanently (its Content Management row goes too).
    await payload.update({ collection: 'places', id: place.id, data: { deletedAt: new Date().toISOString() } as never, ...as(admin) })
    await payload.delete({ collection: 'places', id: place.id, trash: true, ...as(admin) })
    expect(await indexRow('places', place.id)).toBeUndefined()
    expect(await audit('places', place.id)).toEqual(expect.arrayContaining(['record.trashed', 'record.restored', 'record.deleted']))
  })

  it('moving to the Trash needs Delete, stays within scope, and cannot change content on the way', async () => {
    const place = await livePlace('rules')
    const editor = await user({ permissions: [grant('places', 'all', 'view', 'edit')] })
    await expect(
      payload.update({ collection: 'places', id: place.id, data: { deletedAt: new Date().toISOString() } as never, ...as(editor) }),
    ).rejects.toThrow()
    const deleter = await user({ permissions: [grant('places', 'all', 'view', 'delete')] })
    await expect(
      payload.update({ collection: 'places', id: place.id, data: { deletedAt: new Date().toISOString(), name: 'Sneaky' } as never, ...as(deleter) }),
    ).rejects.toThrow()
    const scoped = await user({ permissions: [grant('places', 'assigned', 'view', 'delete')] })
    await expect(
      payload.update({ collection: 'places', id: place.id, data: { deletedAt: new Date().toISOString() } as never, ...as(scoped) }),
    ).rejects.toThrow()
    expect((await payload.findByID({ collection: 'places', id: place.id, ...PUBLIC })).name).toBe(`Live rules ${run}`)
  })

  it('records with their own rules (development projects) and their documents can be moved to the Trash too', async () => {
    const project = await payload.create({
      collection: 'development-projects',
      locale: 'en',
      data: { title: `Trash road ${run}`, category: 'roads' } as never,
      draft: true,
    })
    ids.projects.push(project.id)
    const d = await payload.create({
      collection: 'documents',
      locale: 'en',
      data: { title: `Trash doc ${run}`, kind: 'sanction', project: project.id } as never,
      file: { data: PDF, mimetype: 'application/pdf', name: `cw-${run}.pdf`, size: PDF.length },
      overrideAccess: true,
    })
    ids.documents.push(d.id)
    const staff = await user({ permissions: [grant('development-projects', 'all', 'view', 'delete')] })
    await payload.update({ collection: 'documents', id: d.id, data: { deletedAt: new Date().toISOString() } as never, ...as(staff) })
    await expect(payload.update({ collection: 'documents', id: d.id, data: { deletedAt: null } as never, trash: true, ...as(staff) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'documents', id: d.id, trash: true, ...as(staff) })).rejects.toThrow()
    await payload.update({ collection: 'development-projects', id: project.id, data: { deletedAt: new Date().toISOString() } as never, ...as(staff) })
    expect(await indexRow('development-projects', project.id)).toMatchObject({ state: 'trashed' })
  })
})

describe('Compatibility with the previous version of the site', () => {
  it('the old single scope column is kept in step and never wider than the new settings', async () => {
    const u = await user({ permissions: [{ module: 'places', viewScope: 'all', modifyScope: 'selected', view: true, edit: true }] })
    const row = await payload.db.findOne<{ id: number; permissions?: { scope?: string }[] }>({ collection: 'users', where: { id: { equals: u.id } } })
    expect(row?.permissions?.[0]?.scope).toBe('assigned')
  })
})
