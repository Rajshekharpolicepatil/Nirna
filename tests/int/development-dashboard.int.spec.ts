import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { financeTotals, projectCounts, recentDecisions, recentUpdates } from '@/components/development/dashboard'
import type { User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 3, Stage 3.6 — the dashboard's figures equal the sums of the eligible public records, and
 * drafts, unapproved entries and unapproved minutes change nothing. Compared as differences, so
 * whatever is already in the LOCAL test database does not matter. Everything removed after.
 */
let payload: Payload
const run = `db${Date.now().toString(36)}`
const made = { users: [] as number[], projects: [] as number[], updates: [] as number[], years: [] as number[], sources: [] as number[], tx: [] as number[], meetings: [] as number[], resolutions: [] as number[] }
let boss: User
const asBoss = () => ({ overrideAccess: true as const, user: { ...boss, collection: 'users' } as never })
const Y = 2040 + (Date.now() % 9)
const rich = (text: string) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] },
})

async function project(status: string, published = true) {
  const p = await payload.create({ collection: 'development-projects', locale: 'en', draft: !published, data: { title: `Dash ${run} ${status} ${made.projects.length}`, category: 'roads', status, ...(published && { _status: 'published' }) } as never, overrideAccess: true })
  made.projects.push(p.id)
  return p
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  boss = (await payload.create({ collection: 'users', data: { email: `db-boss-${run}@test.local`, password: 'Honge-mara-7713-Qs', name: 'Dash Boss', role: 'super-admin', accountStatus: 'active' } as never })) as User
  made.users.push(boss.id)
})

afterAll(async () => {
  vi.restoreAllMocks()
  const del = async (collection: string, ids: number[]) => {
    for (const id of ids) await payload.delete({ collection: collection as never, id, overrideAccess: true }).catch(() => undefined)
  }
  for (const id of made.meetings) await payload.delete({ collection: 'notifications', where: { dedupeKey: { like: `meeting:${id}:` } }, overrideAccess: true }).catch(() => undefined)
  await del('meeting-resolutions', made.resolutions)
  await del('meetings', made.meetings)
  await del('fund-transactions', [...made.tx].reverse())
  await del('project-updates', made.updates)
  await del('development-projects', made.projects)
  await del('funding-sources', made.sources)
  await del('financial-years', made.years)
  await del('users', made.users)
})

describe('dashboard figures', () => {
  it('project counts = published projects per status; drafts change nothing', async () => {
    const before = await projectCounts()
    for (const s of ['proposed', 'approved', 'approved', 'in_progress', 'on_hold']) await project(s)
    await project('approved', false) // a draft
    const after = await projectCounts()
    expect(after.total - before.total).toBe(5)
    expect(after.byStatus.approved - before.byStatus.approved).toBe(2)
    expect(after.byStatus.proposed - before.byStatus.proposed).toBe(1)
    expect(after.byStatus.in_progress - before.byStatus.in_progress).toBe(1)
    expect(after.byStatus.on_hold - before.byStatus.on_hold).toBe(1)
    expect(after.total).toBe(Object.values(after.byStatus).reduce((a, b) => a + b, 0))
  })

  it('finances = approved entries only (received, with documents, spent, balance)', async () => {
    const fy = await payload.create({ collection: 'financial-years', data: { label: `${Y}-${String((Y + 1) % 100).padStart(2, '0')}` } as never, overrideAccess: true })
    made.years.push(fy.id)
    const src = await payload.create({ collection: 'funding-sources', locale: 'en', data: { name: `Dash scheme ${run}`, type: 'state' } as never, overrideAccess: true })
    made.sources.push(src.id)
    const proj = await project('in_progress')
    const entry = async (data: Record<string, unknown>, approve = true) => {
      const t = await payload.create({
        collection: 'fund-transactions',
        locale: 'en',
        data: { fundingSource: src.id, financialYear: fy.id, date: `${Y}-08-0${made.tx.length + 1}T00:00:00.000Z`, description: 'Dashboard test', voucherNumber: `D-${run}-${made.tx.length}`, ...data } as never,
        ...asBoss(),
      })
      made.tx.push(t.id)
      if (approve) {
        await payload.update({ collection: 'fund-transactions', id: t.id, locale: 'en', data: { approvalStatus: 'submitted' } as never, ...asBoss() })
        await payload.update({ collection: 'fund-transactions', id: t.id, locale: 'en', data: { approvalStatus: 'approved' } as never, ...asBoss() })
      }
    }
    const before = await financeTotals()
    await entry({ type: 'receipt', amount: 50000 })
    await entry({ type: 'expenditure', amount: 12000.5, project: proj.id, payee: 'Works Co' })
    await entry({ type: 'receipt', amount: 99999 }, false) // a draft: counts nowhere
    const after = await financeTotals()
    expect(after.received - before.received).toBe(5_000_000)
    expect(after.spent - before.spent).toBe(1_200_050)
    expect(after.balance - before.balance).toBe(3_799_950)
    expect(after.verifiedReceived - before.verifiedReceived).toBe(0) // no document attached
    expect(after.balance).toBe(after.received - after.spent)
  })

  it('recent updates are public updates of published projects; recent decisions only from approved minutes', async () => {
    const live = await project('in_progress')
    const hidden = await project('in_progress', false)
    const update = async (projectId: number, title: string, visibility = 'public') => {
      const u = await payload.create({ collection: 'project-updates', locale: 'en', data: { project: projectId, title, visibility, date: new Date().toISOString() } as never, overrideAccess: true })
      made.updates.push(u.id)
    }
    await update(live.id, `Public step ${run}`)
    await update(live.id, `Internal step ${run}`, 'internal')
    await update(hidden.id, `Draft project step ${run}`)
    const titles = (await recentUpdates('en', 50)).map((u) => u.title)
    expect(titles).toContain(`Public step ${run}`)
    expect(titles).not.toContain(`Internal step ${run}`)
    expect(titles).not.toContain(`Draft project step ${run}`)

    const m = await payload.create({
      collection: 'meetings',
      locale: 'en',
      draft: true,
      data: { title: `Dash Sabha ${run}`, type: 'gram_sabha', startsAt: new Date(Date.now() - 3 * 86400_000).toISOString(), venue: 'Hall', agenda: rich('Agenda') } as never,
      ...asBoss(),
    })
    made.meetings.push(m.id)
    await payload.update({ collection: 'meetings', id: m.id, locale: 'en', data: { _status: 'published', status: 'held', minutes: rich('Minutes'), minutesStatus: 'draft' } as never, ...asBoss() })
    const r = await payload.create({ collection: 'meeting-resolutions', locale: 'en', data: { meeting: m.id, title: `Dash decision ${run}`, decision: 'passed' } as never, ...asBoss() })
    made.resolutions.push(r.id)
    expect((await recentDecisions('en', 50)).map((x) => x.title)).not.toContain(`Dash decision ${run}`)
    await payload.update({ collection: 'meetings', id: m.id, locale: 'en', data: { _status: 'published', minutesStatus: 'approved' } as never, ...asBoss() })
    expect((await recentDecisions('en', 50)).map((x) => x.title)).toContain(`Dash decision ${run}`)
  })
})
