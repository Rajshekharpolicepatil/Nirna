import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Event, News, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 2 — staff permissions (mandatory test areas 2, 3, 7 and part of 9). Every check goes
 * through `overrideAccess: false` with the person as the user, exactly like a REST/GraphQL or
 * admin request. LOCAL database only.
 */
let payload: Payload
let admin: User
const run = `p${Date.now().toString(36)}`
const ids = { users: [] as number[], events: [] as number[], news: [] as number[], residents: [] as number[] }

type Grant = { module: 'news' | 'events'; viewScope?: 'all' | 'assigned'; modifyScope?: 'all' | 'assigned'; view?: boolean; create?: boolean; edit?: boolean; publish?: boolean; delete?: boolean }

const as = (user: unknown) => ({ overrideAccess: false as const, user: user as User })
const reload = (id: number) => payload.findByID({ collection: 'users', id, depth: 0 })

async function staff(...grants: Grant[]) {
  const u = await payload.create({
    collection: 'users',
    data: {
      email: `staff-${ids.users.length}-${run}@test.local`,
      password: `pw-${run}-${ids.users.length}!Aa`,
      name: `Staff ${ids.users.length}`,
      role: 'staff',
      accountStatus: 'active',
      permissions: grants.map((g) => ({ viewScope: 'all', modifyScope: 'all', ...g })),
    } as never,
  })
  ids.users.push(u.id)
  return u
}

/** An event created by the system (Super Admin), as draft or published. */
async function event(status: 'draft' | 'published', assignedTo: number[] = []) {
  const e = await payload.create({
    collection: 'events',
    locale: 'en',
    data: { name: `Event ${ids.events.length} ${run}`, startDate: '2026-12-01T10:00:00.000Z', _status: status, assignedTo } as never,
  })
  ids.events.push(e.id)
  return e as Event
}

async function article(status: 'draft' | 'published', extra: Partial<News> = {}) {
  const n = await payload.create({
    collection: 'news',
    locale: 'en',
    data: { title: `Article ${ids.news.length} ${run}`, status, category: 'village', coverageLocation: 'nirna', newsOrigin: 'admin', ...extra } as never,
  })
  ids.news.push(n.id)
  return n
}

const eventData = (extra: Record<string, unknown> = {}) =>
  ({ name: `New event ${run} ${Math.random().toString(36).slice(2, 6)}`, startDate: '2026-12-02T10:00:00.000Z', ...extra }) as never

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  admin = await payload.create({
    collection: 'users',
    data: { email: `perm-admin-${run}@test.local`, password: `pw-${run}-adm!Aa`, name: 'Perm Admin', role: 'super-admin', accountStatus: 'active' },
  })
  ids.users.push(admin.id)
})

afterAll(async () => {
  for (const id of ids.news) await payload.delete({ collection: 'news', id, trash: true }).catch(() => undefined)
  for (const id of ids.events) await payload.delete({ collection: 'events', id, trash: true }).catch(() => undefined)
  for (const id of ids.residents) await payload.delete({ collection: 'residents', id }).catch(() => undefined)
  for (const id of ids.users.reverse()) await payload.delete({ collection: 'users', id }).catch(() => undefined)
})

describe('Test 2 — the five permissions are independent', () => {
  it('View only: sees drafts, cannot create, edit, publish or delete', async () => {
    const s = await staff({ module: 'events', view: true })
    const draft = await event('draft')
    await expect(payload.findByID({ collection: 'events', id: draft.id, draft: true, ...as(s) })).resolves.toMatchObject({ id: draft.id })
    await expect(payload.create({ collection: 'events', locale: 'en', data: eventData(), ...as(s) })).rejects.toThrow()
    await expect(payload.update({ collection: 'events', id: draft.id, locale: 'en', data: { name: 'x' }, ...as(s) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'events', id: draft.id, ...as(s) })).rejects.toThrow()
  })

  it('Create only: can save a new draft, but not publish it or edit afterwards', async () => {
    const s = await staff({ module: 'events', create: true })
    const created = await payload.create({ collection: 'events', locale: 'en', data: eventData(), draft: true, ...as(s) })
    ids.events.push(created.id)
    expect(created._status).toBe('draft')
    await expect(
      payload.create({ collection: 'events', locale: 'en', data: eventData({ _status: 'published' }), ...as(s) }),
    ).rejects.toThrow(/permission to publish/)
    await expect(payload.update({ collection: 'events', id: created.id, locale: 'en', data: { name: 'changed' }, draft: true, ...as(s) })).rejects.toThrow()
  })

  it('Edit only: can change a draft, cannot create, publish or delete', async () => {
    const s = await staff({ module: 'events', edit: true })
    const draft = await event('draft')
    const saved = await payload.update({ collection: 'events', id: draft.id, locale: 'en', data: { name: `Edited ${run}` }, draft: true, ...as(s) })
    expect(saved.name).toBe(`Edited ${run}`)
    await expect(payload.create({ collection: 'events', locale: 'en', data: eventData(), ...as(s) })).rejects.toThrow()
    await expect(
      payload.update({ collection: 'events', id: draft.id, locale: 'en', data: { _status: 'published' }, ...as(s) }),
    ).rejects.toThrow(/permission to publish/)
    await expect(payload.delete({ collection: 'events', id: draft.id, ...as(s) })).rejects.toThrow()
  })

  it('Publish only: can publish what is there, but cannot change its content', async () => {
    const s = await staff({ module: 'events', publish: true })
    const draft = await event('draft')
    const published = await payload.update({ collection: 'events', id: draft.id, locale: 'en', data: { _status: 'published' }, ...as(s) })
    expect(published._status).toBe('published')
    await expect(
      payload.update({ collection: 'events', id: draft.id, locale: 'en', data: { name: 'sneaky change', _status: 'published' }, ...as(s) }),
    ).rejects.toThrow(/permission to edit/)
  })

  it('Delete only: can move to the Trash, nothing else (permanent deletion is for the Super Admin)', async () => {
    const s = await staff({ module: 'events', delete: true })
    const e = await event('published')
    await expect(payload.update({ collection: 'events', id: e.id, locale: 'en', data: { name: 'x' }, ...as(s) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'events', id: e.id, ...as(s) })).rejects.toThrow()
    await expect(
      payload.update({ collection: 'events', id: e.id, data: { deletedAt: new Date().toISOString() } as never, ...as(s) }),
    ).resolves.toMatchObject({ id: e.id })
  })

  it('a permission in one module gives nothing in another', async () => {
    const s = await staff({ module: 'news', view: true, create: true, edit: true, publish: true, delete: true })
    await expect(payload.create({ collection: 'events', locale: 'en', data: eventData(), ...as(s) })).rejects.toThrow()
    const draft = await event('draft')
    const visible = await payload.find({ collection: 'events', where: { id: { equals: draft.id } }, draft: true, ...as(s) })
    expect(visible.docs).toHaveLength(0)
  })

  it('changes by the Super Admin apply to the very next request', async () => {
    const s = await staff({ module: 'events', view: true })
    await expect(payload.create({ collection: 'events', locale: 'en', data: eventData(), draft: true, ...as(s) })).rejects.toThrow()
    await payload.update({ collection: 'users', id: s.id, data: { permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true }] } as never, ...as(admin) })
    const created = await payload.create({ collection: 'events', locale: 'en', data: eventData(), draft: true, ...as(await reload(s.id)) })
    ids.events.push(created.id)
    await payload.update({ collection: 'users', id: s.id, data: { permissions: [] } as never, ...as(admin) })
    await expect(payload.create({ collection: 'events', locale: 'en', data: eventData(), draft: true, ...as(await reload(s.id)) })).rejects.toThrow()
  })

  it('staff cannot give themselves permissions', async () => {
    const s = await staff({ module: 'events', view: true })
    await payload.update({
      collection: 'users',
      id: s.id,
      data: { permissions: [{ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, create: true, edit: true, publish: true, delete: true }], role: 'super-admin' } as never,
      ...as(s),
    })
    const after = await reload(s.id)
    expect(after.role).toBe('staff')
    expect(after.permissions?.[0]).toMatchObject({ create: false, publish: false })
  })
})

describe('Test 3 — record scopes', () => {
  it('Assigned records only: unassigned drafts are invisible and nothing unassigned can be changed', async () => {
    const s = await staff({ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true, edit: true, delete: true })
    const mine = await event('draft', [s.id])
    const notMine = await event('draft')
    const notMinePublished = await event('published')
    const list = await payload.find({ collection: 'events', where: { name: { like: run } }, draft: true, limit: 100, locale: 'en', ...as(s) })
    const seen = list.docs.map((d) => d.id)
    expect(seen).toContain(mine.id)
    expect(seen).not.toContain(notMine.id)
    await expect(payload.findByID({ collection: 'events', id: notMine.id, draft: true, ...as(s) })).rejects.toThrow()
    await expect(payload.update({ collection: 'events', id: notMinePublished.id, locale: 'en', data: { name: 'x' }, ...as(s) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'events', id: notMine.id, ...as(s) })).rejects.toThrow()
    const edited = await payload.update({ collection: 'events', id: mine.id, locale: 'en', data: { name: `Mine ${run}` }, draft: true, ...as(s) })
    expect(edited.name).toBe(`Mine ${run}`)
  })

  it('All records: every record in the module, still only with the switches held', async () => {
    const s = await staff({ module: 'events', viewScope: 'all', modifyScope: 'all', view: true, edit: true })
    const other = await event('draft')
    await expect(payload.findByID({ collection: 'events', id: other.id, draft: true, ...as(s) })).resolves.toMatchObject({ id: other.id })
    await expect(payload.delete({ collection: 'events', id: other.id, ...as(s) })).rejects.toThrow()
  })

  it('an assignment never grants a permission the person does not have', async () => {
    const s = await staff({ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true })
    const assigned = await event('draft', [s.id])
    await expect(payload.update({ collection: 'events', id: assigned.id, locale: 'en', data: { name: 'x' }, draft: true, ...as(s) })).rejects.toThrow()
  })

  it('new records by an "assigned only" staff member are assigned to them; staff cannot assign', async () => {
    const s = await staff({ module: 'events', viewScope: 'assigned', modifyScope: 'assigned', view: true, create: true, edit: true })
    const other = await staff({ module: 'events', view: true })
    const created = await payload.create({ collection: 'events', locale: 'en', data: eventData({ assignedTo: [other.id] }), draft: true, ...as(s) })
    ids.events.push(created.id)
    const raw = await payload.findByID({ collection: 'events', id: created.id, draft: true, depth: 0 })
    expect(raw.assignedTo).toEqual([s.id])
    await payload.update({ collection: 'events', id: created.id, locale: 'en', data: { assignedTo: [other.id] }, draft: true, ...as(s) })
    expect((await payload.findByID({ collection: 'events', id: created.id, draft: true, depth: 0 })).assignedTo).toEqual([s.id])
  })

  it('News scope works the same way', async () => {
    const s = await staff({ module: 'news', viewScope: 'assigned', modifyScope: 'assigned', view: true, edit: true })
    const mine = await article('draft', { assignedTo: [s.id] } as never)
    const notMine = await article('draft')
    await expect(payload.findByID({ collection: 'news', id: mine.id, ...as(s) })).resolves.toMatchObject({ id: mine.id })
    await expect(payload.findByID({ collection: 'news', id: notMine.id, ...as(s) })).rejects.toThrow()
    await expect(payload.update({ collection: 'news', id: notMine.id, locale: 'en', data: { title: 'x' }, ...as(s) })).rejects.toThrow()
  })
})

describe('Test 7 — publishing', () => {
  it('staff with Publish publish News directly, no approval', async () => {
    const s = await staff({ module: 'news', view: true, create: true, edit: true, publish: true })
    const n = await payload.create({ collection: 'news', locale: 'en', data: { title: `Staff live ${run}`, status: 'published', category: 'village', coverageLocation: 'nirna' } as never, ...as(s) })
    ids.news.push(n.id)
    expect(n.status).toBe('published')
    expect(n.publishedAt).toBeTruthy()
    const raw = await payload.findByID({ collection: 'news', id: n.id, depth: 0 })
    expect(raw.author).toBe(s.id) // the server sets the author, not the browser
  })

  it('staff without Publish save drafts only; they cannot publish, unpublish or change live news', async () => {
    const s = await staff({ module: 'news', view: true, create: true, edit: true })
    await expect(
      payload.create({ collection: 'news', locale: 'en', data: { title: `Nope ${run}`, status: 'published', category: 'village', coverageLocation: 'nirna' } as never, ...as(s) }),
    ).rejects.toThrow(/permission to publish/)
    const draft = await payload.create({ collection: 'news', locale: 'en', data: { title: `Staff draft ${run}`, category: 'village', coverageLocation: 'nirna' } as never, ...as(s) })
    ids.news.push(draft.id)
    expect(draft.status).toBe('draft')
    await expect(payload.update({ collection: 'news', id: draft.id, data: { status: 'published' }, ...as(s) })).rejects.toThrow(/permission to publish/)
    const live = await article('published')
    await expect(payload.update({ collection: 'news', id: live.id, locale: 'en', data: { title: 'changed' }, ...as(s) })).rejects.toThrow()
    await expect(payload.update({ collection: 'news', id: live.id, data: { status: 'unpublished' }, ...as(s) })).rejects.toThrow()
    // …and someone who has Publish can publish their draft.
    const publisher = await staff({ module: 'news', view: true, publish: true })
    const done = await payload.update({ collection: 'news', id: draft.id, data: { status: 'published' }, ...as(publisher) })
    expect(done.status).toBe('published')
  })

  it('Featured / Announcement need News → Publish; reporters never set them', async () => {
    const editor = await staff({ module: 'news', view: true, create: true, edit: true })
    const n = await payload.create({ collection: 'news', locale: 'en', data: { title: `Feat ${run}`, featured: true, showAsAnnouncement: true, category: 'village', coverageLocation: 'nirna' } as never, ...as(editor) })
    ids.news.push(n.id)
    expect(n.featured).toBe(false)
    expect(n.showAsAnnouncement).toBe(false)
  })

  it('staff with Delete move news to the Trash, but cannot restore or delete permanently', async () => {
    const s = await staff({ module: 'news', view: true, delete: true })
    const live = await article('published')
    await payload.update({ collection: 'news', id: live.id, data: { deletedAt: new Date().toISOString() }, ...as(s) })
    expect((await payload.findByID({ collection: 'news', id: live.id, trash: true })).status).toBe('deleted')
    await expect(payload.update({ collection: 'news', id: live.id, trash: true, data: { deletedAt: null }, ...as(s) })).rejects.toThrow()
    await expect(payload.delete({ collection: 'news', id: live.id, trash: true, ...as(s) })).rejects.toThrow()
  })
})

describe('Reporters (§5) and other roles', () => {
  it('reporters read other reporters’ drafts and external items, but change only their own', async () => {
    const mk = (n: string) =>
      payload.create({
        collection: 'users',
        data: { email: `${n}-${run}@test.local`, password: `pw-${run}-${n}!Aa`, name: n, role: 'reporter', accountStatus: 'active', coverageLocation: 'nirna' },
      })
    const a = await mk('rep-a')
    const b = await mk('rep-b')
    ids.users.push(a.id, b.id)
    const bDraft = await payload.create({ collection: 'news', locale: 'en', data: { title: `B draft ${run}`, category: 'village', coverageLocation: 'nirna' } as never, ...as(b) })
    ids.news.push(bDraft.id)
    const external = await article('pending-review' as never, { newsOrigin: 'external_api', sourceName: 'Example' } as never)
    await expect(payload.findByID({ collection: 'news', id: bDraft.id, ...as(a) })).resolves.toMatchObject({ id: bDraft.id })
    await expect(payload.findByID({ collection: 'news', id: external.id, ...as(a) })).resolves.toMatchObject({ id: external.id })
    await expect(payload.update({ collection: 'news', id: bDraft.id, locale: 'en', data: { title: 'x' }, ...as(a) })).rejects.toThrow()
    await expect(payload.update({ collection: 'news', id: external.id, data: { status: 'published' }, ...as(a) })).rejects.toThrow()
    // The public still never sees a draft.
    await expect(payload.findByID({ collection: 'news', id: bDraft.id, overrideAccess: false })).rejects.toThrow()
  })

  it('staff without any module rights get published content only, and no admin sections', async () => {
    const s = await staff()
    const draft = await event('draft')
    const list = await payload.find({ collection: 'events', where: { id: { equals: draft.id } }, draft: true, ...as(s) })
    expect(list.docs).toHaveLength(0)
    const hidden = payload.collections.events.config.admin.hidden as (a: { user: unknown }) => boolean
    expect(hidden({ user: s })).toBe(true)
    expect(hidden({ user: await staff({ module: 'events', view: true }) })).toBe(false)
  })
})

describe('Test 9 (part) — no back doors through draft history or unlocking', () => {
  it('a signed-in resident cannot read drafts or draft history of any collection', async () => {
    const r = await payload.create({
      collection: 'residents',
      data: { email: `perm-res-${run}@test.local`, password: `pw-${run}-res!Aa`, name: 'Res', accountStatus: 'active', _verified: true } as never,
    })
    ids.residents.push(r.id)
    const resident = { ...r, collection: 'residents' }
    await event('draft')
    for (const collection of ['events', 'places', 'facilities', 'map-locations', 'pages', 'news'] as const) {
      const versions = await payload.findVersions({ collection, limit: 5, ...as(resident) }).catch(() => ({ docs: [] }))
      expect(versions.docs, collection).toHaveLength(0)
    }
    const drafts = await payload.find({ collection: 'events', where: { _status: { equals: 'draft' } }, draft: true, ...as(resident) })
    expect(drafts.docs).toHaveLength(0)
  })

  it('only the Super Admin can unlock a locked account', async () => {
    const s = await staff({ module: 'events', view: true })
    const unlock = payload.collections.users.config.access.unlock!
    expect(await unlock({ req: { user: s } as never })).toBe(false)
    expect(await unlock({ req: { user: { collection: 'residents', id: 1 } } as never })).toBe(false)
    expect(await unlock({ req: { user: admin } as never })).toBe(true)
  })
})
