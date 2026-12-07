import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { approvedLedger, projectSpending } from '@/components/development/finance'
import type { FundTransaction, User } from '@/payload-types'
import config from '@/payload.config'

/**
 * Phase 3, Stage 3.3 — Financial transparency through the real server rules (Local API with each
 * person's access, as REST applies): the Finance permission, draft → submitted → approved (Super
 * Admin only), the locks, reversals, duplicate and overspending checks, closed years, what the
 * public sees, supporting documents, notices and the audit trail. LOCAL test database; removed after.
 */
let payload: Payload
const run = `ft${Date.now().toString(36)}`
const PASSWORD = 'Tamarind-grove-4417-Qe'
const made = { users: [] as number[], projects: [] as number[], years: [] as number[], sources: [] as number[], tx: [] as number[], documents: [] as number[] }
// Two far-future years nobody else uses (removed afterwards).
const Y = 2050 + (Date.now() % 20) * 2
const label = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`
const inYear = (day = '06-15') => `${Y}-${day}T00:00:00.000Z`
let openYear: number
let closedYear: number
let project: number
let superAdmin: User
let clerk: User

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
const PUBLIC = { overrideAccess: false as const, user: null }
const grant = (module: string, scope: string, ...actions: string[]) => ({
  module,
  viewScope: scope,
  modifyScope: scope,
  ...Object.fromEntries(['view', 'create', 'edit', 'publish', 'delete'].map((a) => [a, actions.includes(a)])),
})
async function makeUser(tag: string, role: User['role'], extra: Record<string, unknown> = {}) {
  const u = await payload.create({
    collection: 'users',
    data: { email: `ft-${tag}-${run}@test.local`, password: PASSWORD, name: `Finance ${tag}`, role, accountStatus: 'active', ...extra } as never,
  })
  made.users.push(u.id)
  return (await payload.update({ collection: 'users', id: u.id, data: { accountStatus: 'active' } as never })) as User
}
async function source() {
  const s = await payload.create({ collection: 'funding-sources', locale: 'en', data: { name: `Scheme ${run} ${made.sources.length}`, type: 'state' } as never, overrideAccess: true })
  made.sources.push(s.id)
  return s.id
}
let voucherNo = 0
/** A new entry by `by` (the clerk by default), as a draft unless the data says otherwise. */
async function entry(fundingSource: number, data: Record<string, unknown>, by: User = clerk) {
  const t = (await payload.create({
    collection: 'fund-transactions',
    locale: 'en',
    data: { financialYear: openYear, date: inYear(), description: `Entry ${run}`, voucherNumber: `V-${run}-${++voucherNo}`, fundingSource, ...data } as never,
    ...asUser(by),
  })) as FundTransaction
  made.tx.push(t.id)
  return t
}
const move = (id: number, approvalStatus: string, by: User, extra: Record<string, unknown> = {}) =>
  payload.update({ collection: 'fund-transactions', id, locale: 'en', data: { approvalStatus, ...extra } as never, ...asUser(by) }) as Promise<FundTransaction>
/** Submitted by the clerk, approved by the Super Admin. */
async function approved(fundingSource: number, data: Record<string, unknown>) {
  const t = await entry(fundingSource, data)
  await move(t.id, 'submitted', clerk)
  return move(t.id, 'approved', superAdmin)
}

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  vi.spyOn(payload, 'sendEmail').mockImplementation(async () => undefined as never)
  for (const [y, status] of [
    [Y, 'open'],
    [Y + 1, 'closed'],
  ] as const) {
    const fy = await payload.create({ collection: 'financial-years', data: { label: label(y), status } as never, overrideAccess: true })
    made.years.push(fy.id)
  }
  ;[openYear, closedYear] = made.years
  const p = await payload.create({ collection: 'development-projects', locale: 'en', data: { title: `Tank ${run}`, category: 'water', _status: 'published' } as never, overrideAccess: true })
  made.projects.push(p.id)
  project = p.id
  superAdmin = await makeUser('boss', 'super-admin')
  clerk = await makeUser('clerk', 'staff', { permissions: [grant('finance', 'all', 'view', 'create', 'edit', 'delete')] })
})

afterAll(async () => {
  vi.restoreAllMocks()
  const del = async (collection: never, ids: number[]) => {
    for (const id of ids) await payload.delete({ collection, id, overrideAccess: true }).catch(() => undefined)
  }
  await payload
    .delete({ collection: 'notifications', where: { link: { in: made.tx.map((id) => `/admin/collections/fund-transactions/${id}`) } }, overrideAccess: true })
    .catch(() => undefined)
  await del('documents' as never, made.documents)
  await del('fund-transactions' as never, [...made.tx].reverse()) // reversals before what they reverse
  await del('development-projects' as never, made.projects)
  await del('funding-sources' as never, made.sources)
  await del('financial-years' as never, made.years)
  await del('users' as never, made.users)
})

describe('the Finance permission', () => {
  it('can only be given for "All records"', async () => {
    const err = await makeUser('scoped', 'staff', { permissions: [grant('finance', 'assigned', 'view', 'create')] }).catch((e: unknown) => e)
    expect(JSON.stringify((err as { data?: unknown }).data)).toMatch(/Finance can only be given for \\"All records\\"/)
  })

  it('staff without Finance, reporters and the public cannot create, change or see drafts', async () => {
    const s = await source()
    const draft = await entry(s, { type: 'receipt', amount: 100 })
    const dpOnly = await makeUser('dp', 'staff', { permissions: [grant('development-projects', 'all', 'view', 'create', 'edit', 'publish')] })
    const reporter = await makeUser('reporter', 'reporter', { coverageLocation: 'nirna' })
    for (const [who, opts] of [['staff without Finance', asUser(dpOnly)], ['reporter', asUser(reporter)], ['public', PUBLIC]] as const) {
      await expect(payload.create({ collection: 'fund-transactions', data: { type: 'receipt', amount: 1, fundingSource: s, financialYear: openYear, date: inYear(), description: 'x', voucherNumber: 'X1' } as never, ...opts }), who).rejects.toThrow()
      await expect(payload.update({ collection: 'fund-transactions', id: draft.id, data: { description: 'changed' } as never, ...opts }), who).rejects.toThrow()
      const seen = await payload.find({ collection: 'fund-transactions', where: { id: { equals: draft.id } }, ...opts })
      expect(seen.totalDocs, who).toBe(0)
    }
  })
})

describe('approval (D3, D4)', () => {
  it('staff draft and submit; only the Super Admin approves; approved entries are locked for everyone', async () => {
    const s = await source()
    const t = await entry(s, { type: 'receipt', amount: 2500.5 })
    expect(t).toMatchObject({ approvalStatus: 'draft', amountPaise: 250050, amount: 2500.5 })
    expect(t.reference).toMatch(/^FT-\d{4}-\d{6}$/)
    // Staff cannot create an approved entry, nor skip straight to approved.
    await expect(entry(s, { type: 'receipt', amount: 1, approvalStatus: 'approved' })).rejects.toThrow()
    await expect(move(t.id, 'approved', clerk)).rejects.toThrow(/Only the Super Admin/)

    const submitted = await move(t.id, 'submitted', clerk)
    expect(submitted.approvalStatus).toBe('submitted')
    await expect(move(t.id, 'approved', clerk)).rejects.toThrow(/Only the Super Admin/)
    await expect(move(t.id, 'rejected', clerk, { rejectionReason: 'no' })).rejects.toThrow(/Only the Super Admin/)

    const ok = await move(t.id, 'approved', superAdmin)
    expect(ok.approvalStatus).toBe('approved')
    const full = await payload.findByID({ collection: 'fund-transactions', id: t.id, depth: 0, overrideAccess: true })
    expect(full).toMatchObject({ createdBy: clerk.id, submittedBy: clerk.id, decidedBy: superAdmin.id })

    // Locked: no edit, no status change, no delete — the Super Admin included.
    for (const who of [clerk, superAdmin]) {
      await expect(payload.update({ collection: 'fund-transactions', id: t.id, data: { description: 'edited' } as never, ...asUser(who) })).rejects.toThrow()
      await expect(move(t.id, 'draft', who)).rejects.toThrow()
      await expect(payload.delete({ collection: 'fund-transactions', id: t.id, ...asUser(who) })).rejects.toThrow()
    }
    // Even a hook-level attempt with full access is refused by the rule itself.
    await expect(payload.update({ collection: 'fund-transactions', id: t.id, data: { description: 'edited' } as never, overrideAccess: true })).rejects.toThrow(/approved and locked/)
  })

  it('rejection needs a reason; a rejected entry goes back to the clerk to correct and resubmit', async () => {
    const s = await source()
    const t = await entry(s, { type: 'receipt', amount: 10, approvalStatus: 'submitted' })
    await expect(move(t.id, 'rejected', superAdmin)).rejects.toThrow(/reason/)
    const r = await move(t.id, 'rejected', superAdmin, { rejectionReason: 'Wrong voucher' })
    expect(r.approvalStatus).toBe('rejected')
    const back = await move(t.id, 'draft', clerk, { voucherNumber: `V-${run}-fixed` })
    expect(back.approvalStatus).toBe('draft')
    expect((await move(t.id, 'submitted', clerk)).approvalStatus).toBe('submitted')
  })

  it('submitting notifies the Super Admin; the decision notifies the clerk; every step is in the audit trail', async () => {
    const s = await source()
    const t = await entry(s, { type: 'receipt', amount: 75 })
    await move(t.id, 'submitted', clerk)
    await move(t.id, 'approved', superAdmin)
    const link = `/admin/collections/fund-transactions/${t.id}`
    const notices = await payload.find({ collection: 'notifications', where: { link: { equals: link } }, depth: 0, overrideAccess: true, limit: 50 })
    const to = (id: number) => notices.docs.filter((n) => (typeof n.recipientUser === 'object' ? n.recipientUser?.id : n.recipientUser) === id).map((n) => n.title)
    expect(to(superAdmin.id).join()).toMatch(/waiting for your approval/)
    expect(to(clerk.id).join()).toMatch(/was approved/)
    const audit = await payload.find({ collection: 'audit-log', where: { and: [{ targetCollection: { equals: 'fund-transactions' } }, { recordId: { equals: String(t.id) } }] }, depth: 0, overrideAccess: true, limit: 50 })
    const actions = audit.docs.map((a) => a.action)
    expect(actions).toEqual(expect.arrayContaining(['finance.submitted', 'finance.approved']))
  })
})

describe('entry rules', () => {
  it('refuses missing projects and vouchers, zero amounts, dates outside the year, and closed years', async () => {
    const s = await source()
    await expect(entry(s, { type: 'expenditure', amount: 10, payee: 'Works Co' })).rejects.toThrow(/project/)
    await expect(entry(s, { type: 'receipt', amount: 10, voucherNumber: '' })).rejects.toThrow(/voucher/)
    await expect(entry(s, { type: 'receipt', amount: 0 })).rejects.toThrow(/greater than zero/)
    await expect(entry(s, { type: 'receipt', amount: 1.234 })).rejects.toThrow(/2 decimals/)
    await expect(entry(s, { type: 'receipt', amount: 10, date: `${Y + 1}-04-02T00:00:00.000Z` })).rejects.toThrow(/inside financial year/)
    await expect(entry(s, { type: 'receipt', amount: 10, financialYear: closedYear, date: `${Y + 1}-06-01T00:00:00.000Z` })).rejects.toThrow(/closed/)
    // A payee is kept for spending only.
    const alloc = await entry(s, { type: 'allocation', amount: 10, payee: 'Someone', voucherNumber: '' })
    expect(alloc.payee ?? null).toBeNull()
  })

  it('the same voucher cannot be entered twice; a same-day, same-amount look-alike needs the tick', async () => {
    const s = await source()
    await entry(s, { type: 'receipt', amount: 500, voucherNumber: `rv/${run}/1` })
    await expect(entry(s, { type: 'receipt', amount: 900, voucherNumber: ` RV/${run.toUpperCase()}/1 ` })).rejects.toThrow(/already entered/)
    await expect(entry(s, { type: 'receipt', amount: 500, voucherNumber: `rv/${run}/2` })).rejects.toThrow(/not a duplicate/)
    const ok = await entry(s, { type: 'receipt', amount: 500, voucherNumber: `rv/${run}/2`, notDuplicate: true })
    expect(ok.id).toBeTruthy()
    // A different source or year is a different ledger.
    expect((await entry(await source(), { type: 'receipt', amount: 900, voucherNumber: `rv/${run}/1` })).id).toBeTruthy()
  })

  it('spending may not exceed the approved receipts of its source and year (D5)', async () => {
    const s = await source()
    await approved(s, { type: 'allocation', amount: 100000, voucherNumber: '' })
    await expect(entry(s, { type: 'expenditure', amount: 1, project, payee: 'Works Co', approvalStatus: 'submitted' })).rejects.toThrow(/Not enough funds/)
    await approved(s, { type: 'receipt', amount: 1000 })
    const draft = await entry(s, { type: 'expenditure', amount: 1000.01, project, payee: 'Works Co' }) // drafts may be over
    await expect(move(draft.id, 'submitted', clerk)).rejects.toThrow(/Not enough funds: ₹1,000/)
    const spend = await approved(s, { type: 'expenditure', amount: 600, project, payee: 'Works Co' })
    expect(spend.approvalStatus).toBe('approved')
    await expect(entry(s, { type: 'expenditure', amount: 400.01, project, payee: 'Works Co', approvalStatus: 'submitted' })).rejects.toThrow(/₹400/)
    // Reversing the receipt would leave the spending unfunded.
    const receipts = await payload.find({ collection: 'fund-transactions', where: { and: [{ fundingSource: { equals: s } }, { type: { equals: 'receipt' } }] }, overrideAccess: true, depth: 0 })
    await expect(entry(s, { type: 'reversal', reversalOf: receipts.docs[0]!.id, approvalStatus: 'submitted' })).rejects.toThrow(/Not enough funds/)
  })

  it('a reversal copies the approved entry it corrects, only once, and the totals net it out', async () => {
    const s = await source()
    await approved(s, { type: 'receipt', amount: 5000 })
    const spend = await approved(s, { type: 'expenditure', amount: 1200, project, payee: 'Pipe Co' })
    const notApproved = await entry(s, { type: 'receipt', amount: 1 })
    await expect(entry(s, { type: 'reversal', reversalOf: notApproved.id })).rejects.toThrow(/Only an approved entry/)
    await expect(entry(s, { type: 'reversal' })).rejects.toThrow(/Choose the approved entry/)

    // Whatever the browser sends, amount/source/project come from the original.
    const created = await entry(await source(), { type: 'reversal', reversalOf: spend.id, amount: 1, project: null })
    const rev = await payload.findByID({ collection: 'fund-transactions', id: created.id, depth: 0, overrideAccess: true })
    expect(rev).toMatchObject({ amountPaise: 120000, fundingSource: s, project, reversedType: 'expenditure' })
    await expect(entry(s, { type: 'reversal', reversalOf: spend.id })).rejects.toThrow(/already has a reversal/)
    await move(rev.id, 'submitted', clerk)
    await move(rev.id, 'approved', superAdmin)
    await expect(entry(s, { type: 'reversal', reversalOf: rev.id })).rejects.toThrow(/Only an approved entry/)

    const { bySourceYear } = await approvedLedger(openYear)
    expect(bySourceYear.find((r) => r.fundingSource === s)).toMatchObject({ received: 500000, spent: 0, balance: 500000 })
  })
})

describe('what the public sees', () => {
  it('approved entries only, never internal fields; totals count approved entries only', async () => {
    const s = await source()
    const draft = await entry(s, { type: 'receipt', amount: 300, internalNotes: 'call the bank 98450 11111' })
    const live = await approved(s, { type: 'receipt', amount: 700, internalNotes: 'secret note' })
    const seen = await payload.find({ collection: 'fund-transactions', where: { fundingSource: { equals: s } }, ...PUBLIC })
    expect(seen.docs.map((d) => d.id)).toEqual([live.id])
    const one = seen.docs[0] as unknown as Record<string, unknown>
    for (const field of ['internalNotes', 'rejectionReason', 'notDuplicate', 'createdBy', 'submittedBy', 'decidedBy', 'submittedAt', 'voucherKey']) expect(one[field], field).toBeUndefined()
    expect(JSON.stringify(one)).not.toMatch(/secret|98450/)
    expect(draft.id).not.toBe(live.id)

    const { bySourceYear } = await approvedLedger(openYear)
    expect(bySourceYear.find((r) => r.fundingSource === s)).toMatchObject({ received: 70000, verifiedReceived: 0 })
  })

  it('documents of an entry are public only once it is approved, and count as verification (D6)', async () => {
    const s = await source()
    const t = await entry(s, { type: 'receipt', amount: 900, approvalStatus: 'submitted' })
    const d = await payload.create({
      collection: 'documents',
      locale: 'en',
      data: { title: `Receipt ${run}`, kind: 'bill', visibility: 'public', transaction: t.id } as never,
      file: { data: PDF, mimetype: 'application/pdf', name: `ft-${run}.pdf`, size: PDF.length },
      ...asUser(clerk),
    })
    made.documents.push(d.id)
    const publicDocs = async () => (await payload.find({ collection: 'documents', where: { id: { equals: d.id } }, ...PUBLIC })).totalDocs
    expect(await publicDocs()).toBe(0)
    await move(t.id, 'approved', superAdmin)
    expect(await publicDocs()).toBe(1)
    const { bySourceYear } = await approvedLedger(openYear)
    expect(bySourceYear.find((r) => r.fundingSource === s)).toMatchObject({ received: 90000, verifiedReceived: 90000 })

    // Approved entries get no new documents (from staff); staff without Finance never add any.
    const add = (by: User) =>
      payload.create({
        collection: 'documents',
        locale: 'en',
        data: { title: 'Late', kind: 'bill', visibility: 'public', transaction: t.id } as never,
        file: { data: PDF, mimetype: 'application/pdf', name: `ft-${run}-late.pdf`, size: PDF.length },
        ...asUser(by),
      })
    await expect(add(clerk)).rejects.toThrow(/approved and locked/)
    const dpOnly = await makeUser('dp2', 'staff', { permissions: [grant('development-projects', 'all', 'view', 'create', 'edit')] })
    await expect(add(dpOnly)).rejects.toThrow()
  })

  it('a published project shows its approved spending only', async () => {
    const s = await source()
    await approved(s, { type: 'receipt', amount: 10000 })
    const before = (await projectSpending(project)) ?? 0
    await entry(s, { type: 'expenditure', amount: 50, project, payee: 'Draft Co' })
    await approved(s, { type: 'expenditure', amount: 250, project, payee: 'Works Co' })
    expect(await projectSpending(project)).toBe(before + 25000)
  })
})
