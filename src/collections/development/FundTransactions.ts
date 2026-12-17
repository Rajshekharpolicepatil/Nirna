import {
  type Access,
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type FieldAccess,
  type PayloadRequest,
  type Where,
} from 'payload'

import { can, fieldNeeds, hiddenUnlessModule } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { moneyFields } from '@/fields/money'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { writeAudit } from '@/lib/audit'
import {
  APPROVAL_STATUSES,
  type ApprovalStatus,
  type BaseType,
  type LedgerEntry,
  mayMoveApproval,
  normaliseVoucher,
  TRANSACTION_TYPES,
  transactionReference,
  type TransactionType,
  wouldOverspend,
} from '@/lib/development/finance'
import { toPaise, toRupees } from '@/lib/development/projects'

/**
 * The Panchayat's ledger (Phase 3, Stage 3.3): allocations, funds received, expenditure and
 * reversals, per funding source and financial year. Staff with Finance switches draft and submit;
 * ONLY the Super Admin approves (D4), and only approved entries are public or counted anywhere.
 * Approved entries are locked; mistakes are corrected with a reversal entry (D3).
 */
const MODULE = 'finance' as const
const internal: FieldAccess = fieldNeeds(MODULE, 'view')
const serverOnly = { create: () => false, update: () => false }
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number | null | undefined)) ?? null
const fail = (message: string, status = 400): never => {
  throw new APIError(message, status, undefined, true)
}
const rupees = (paise: number) => `₹${toRupees(paise).toLocaleString('en-IN')}`

/** Approved entries of one funding source and year, as the totals need them. */
async function approvedEntries(req: PayloadRequest, fundingSource: number, financialYear: number, exceptId?: number): Promise<LedgerEntry[]> {
  const found = await req.payload.find({
    collection: 'fund-transactions',
    where: {
      and: [
        { approvalStatus: { equals: 'approved' } },
        { fundingSource: { equals: fundingSource } },
        { financialYear: { equals: financialYear } },
        ...(exceptId ? [{ id: { not_equals: exceptId } }] : []),
      ],
    },
    select: { type: true, reversedType: true, amountPaise: true, fundingSource: true, financialYear: true, project: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })
  return found.docs.map((d) => ({
    type: d.type as TransactionType,
    reversedType: (d.reversedType as BaseType | null) ?? null,
    amountPaise: Number(d.amountPaise ?? 0),
    fundingSource,
    financialYear,
    project: idOf(d.project),
  }))
}

const financeRules: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  const superAdmin = isSuperAdmin(req.user)
  const original = (originalDoc ?? {}) as Record<string, unknown>
  // D3: an approved entry is locked for everyone (corrections only by a reversal entry).
  if (operation === 'update' && original.approvalStatus === 'approved') fail('This entry is approved and locked. Add a reversal entry to correct it.', 403)

  const from = (original.approvalStatus as ApprovalStatus | undefined) ?? 'draft'
  const to = (data.approvalStatus ?? from) as ApprovalStatus
  if (operation === 'create' && to !== 'draft' && to !== 'submitted' && !superAdmin) fail('New entries start as a draft or are submitted for approval.', 403)
  if (operation === 'update' && !mayMoveApproval(from, to, superAdmin)) {
    fail(to === 'approved' || to === 'rejected' ? 'Only the Super Admin can approve or reject financial entries.' : `An entry cannot move from "${from}" to "${to}".`, 403)
  }

  const eff = { ...original, ...data } as Record<string, unknown>
  const type = eff.type as TransactionType
  // Server-recorded fields are never taken from the browser.
  for (const key of ['reversedType', 'voucherKey', 'createdBy', 'submittedBy', 'submittedAt', 'decidedBy', 'decidedAt']) delete data[key]

  // Reversals copy everything from the approved entry they undo.
  if (type === 'reversal') {
    const ofId = idOf(eff.reversalOf)
    if (!ofId) fail('Choose the approved entry this reversal corrects.')
    const of = await req.payload.findByID({ collection: 'fund-transactions', id: ofId!, depth: 0, overrideAccess: true, req, disableErrors: true })
    if (!of || of.approvalStatus !== 'approved' || of.type === 'reversal') fail('Only an approved entry (not a reversal) can be reversed.')
    const already = await req.payload.count({
      collection: 'fund-transactions',
      where: { and: [{ reversalOf: { equals: ofId } }, { approvalStatus: { not_equals: 'rejected' } }, ...(original.id ? [{ id: { not_equals: original.id } }] : [])] },
      overrideAccess: true,
      req,
    })
    if (already.totalDocs) fail('This entry already has a reversal.')
    Object.assign(data, {
      reversedType: of!.type,
      fundingSource: idOf(of!.fundingSource),
      financialYear: idOf(of!.financialYear),
      project: idOf(of!.project),
      amountPaise: Number(of!.amountPaise),
    })
    delete data.amount
    Object.assign(eff, data)
  } else if (data.reversalOf !== undefined) {
    data.reversalOf = null
  }

  const amountPaise = data.amount !== undefined && data.amount !== null ? toPaise(Number(data.amount)) : Number(eff.amountPaise ?? 0)
  if (!(amountPaise > 0)) fail('Enter an amount greater than zero.')
  const fundingSource = idOf(eff.fundingSource)
  const financialYear = idOf(eff.financialYear)
  if (!fundingSource || !financialYear) fail('Choose the funding source and the financial year.')
  if (type === 'expenditure' && !idOf(eff.project)) fail('Expenditure must name the project it was spent on.')
  if ((type === 'receipt' || type === 'expenditure') && !normaliseVoucher(eff.voucherNumber as string)) fail('Enter the voucher or bill number.')
  if (type !== 'expenditure') data.payee = type === 'reversal' ? data.payee : null

  // The year must be open, and the date inside it.
  const year = await req.payload.findByID({ collection: 'financial-years', id: financialYear!, depth: 0, overrideAccess: true, req, disableErrors: true })
  if (!year) fail('Choose a financial year.')
  if (year!.status === 'closed') fail(`Financial year ${year!.label} is closed: nothing can be added or changed.`, 403)
  const date = eff.date ? new Date(eff.date as string) : null
  if (!date || (year!.startDate && date < new Date(year!.startDate)) || (year!.endDate && date > new Date(year!.endDate))) {
    fail(`The date must fall inside financial year ${year!.label}.`)
  }

  // Duplicates: the same voucher may not be entered twice; a same-day, same-amount look-alike
  // needs the "not a duplicate" tick.
  if (type !== 'reversal') {
    const voucherKey = normaliseVoucher(eff.voucherNumber as string)
    data.voucherKey = voucherKey || null
    const others: { and: Where[] } = { and: [{ approvalStatus: { not_equals: 'rejected' } }, { fundingSource: { equals: fundingSource } }, { financialYear: { equals: financialYear } }, { type: { equals: type } }, ...(original.id ? [{ id: { not_equals: original.id } }] : [])] }
    if (voucherKey) {
      const same = await req.payload.count({ collection: 'fund-transactions', where: { and: [...others.and, { voucherKey: { equals: voucherKey } }] }, overrideAccess: true, req })
      if (same.totalDocs) fail(`Voucher ${eff.voucherNumber} is already entered for this source and year.`)
    }
    const day = date!.toISOString().slice(0, 10)
    const lookalike = await req.payload.count({
      collection: 'fund-transactions',
      where: { and: [...others.and, { amountPaise: { equals: amountPaise } }, { date: { greater_than_equal: `${day}T00:00:00.000Z` } }, { date: { less_than_equal: `${day}T23:59:59.999Z` } }] },
      overrideAccess: true,
      req,
    })
    if (lookalike.totalDocs && !eff.notDuplicate) fail('An entry with the same amount and date already exists. Tick "This is not a duplicate" if it really is a separate entry.')
  }

  // D5: spending may not exceed what that source has received (approved) in that year.
  const spends = type === 'expenditure' || (type === 'reversal' && eff.reversedType === 'receipt')
  if (spends && (to === 'submitted' || to === 'approved')) {
    const { available, overspends } = wouldOverspend(await approvedEntries(req, fundingSource!, financialYear!, original.id as number | undefined), amountPaise)
    if (overspends) fail(`Not enough funds: ${rupees(Math.max(0, available))} of approved receipts is left for this source in ${year!.label}.`)
  }

  // Who and when (recorded by the server).
  const now = new Date().toISOString()
  if (operation === 'create' && req.user) data.createdBy = req.user.id
  if (to !== from || operation === 'create') {
    if (to === 'submitted') Object.assign(data, { submittedBy: req.user?.id ?? null, submittedAt: now })
    if (to === 'approved' || to === 'rejected') Object.assign(data, { decidedBy: req.user?.id ?? null, decidedAt: now })
    if (to === 'rejected' && !String(eff.rejectionReason ?? '').trim()) fail('Give the reason for rejecting this entry.')
    if (to === 'draft' || to === 'submitted') data.rejectionReason = to === 'draft' ? eff.rejectionReason ?? null : null
  }
  return data
}

/** Approval steps in the audit trail, and website notices to whoever has to act next. */
const afterApprovalChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  const from = operation === 'create' ? null : (previousDoc?.approvalStatus as ApprovalStatus | undefined)
  const to = doc.approvalStatus as ApprovalStatus
  if (from === to) return doc
  const reference = transactionReference(doc.id, doc.createdAt)
  const action = to === 'submitted' ? 'finance.submitted' : to === 'approved' ? 'finance.approved' : to === 'rejected' ? 'finance.rejected' : from ? 'finance.withdrawn' : null
  if (action) {
    await writeAudit(
      req.payload,
      req,
      {
        action,
        module: MODULE,
        targetCollection: 'fund-transactions',
        recordId: doc.id,
        recordTitle: reference,
        changes: { approvalStatus: { from: from ?? null, to } },
        details: { type: doc.type, amountPaise: doc.amountPaise, ...(to === 'rejected' ? { reason: doc.rejectionReason } : {}) },
      },
      { sameTransaction: true },
    )
  }
  const notify = async (userId: number, title: string, key: string) => {
    await req.payload
      .create({
        collection: 'notifications',
        data: { title, category: 'announcement', language: 'en', link: `/admin/collections/fund-transactions/${doc.id}`, recipientUser: userId, dedupeKey: key },
        overrideAccess: true,
        req,
      })
      .catch(() => undefined) // already sent (same key)
  }
  if (to === 'submitted') {
    const admins = await req.payload.find({
      collection: 'users',
      where: { and: [{ role: { equals: 'super-admin' } }, { accountStatus: { equals: 'active' } }] },
      depth: 0,
      limit: 20,
      overrideAccess: true,
      req,
    })
    for (const a of admins.docs) await notify(a.id, `Financial entry ${reference} is waiting for your approval`, `finance:${doc.id}:submitted:${doc.submittedAt}:${a.id}`)
  }
  const author = idOf(doc.submittedBy) ?? idOf(doc.createdBy)
  if ((to === 'approved' || to === 'rejected') && author && author !== req.user?.id) {
    await notify(author, `Financial entry ${reference} was ${to}`, `finance:${doc.id}:${to}:${doc.decidedAt}`)
  }
  return doc
}

const read: Access = ({ req }) => (isSuperAdmin(req.user) || can(req.user, MODULE, 'view') ? true : { approvalStatus: { equals: 'approved' } })
const audit = auditRecord(MODULE, 'fund-transactions', 'voucherNumber')

export const FundTransactions: CollectionConfig = {
  slug: 'fund-transactions',
  labels: { singular: 'Financial entry', plural: 'Financial entries' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessModule(MODULE),
    useAsTitle: 'voucherNumber',
    defaultColumns: ['reference', 'type', 'amount', 'fundingSource', 'financialYear', 'date', 'approvalStatus'],
    description: 'Allocations, funds received and spending. Staff draft and submit; only the Super Admin approves. Approved entries are public and locked.',
  },
  enableQueryPresets: true,
  defaultSort: '-date',
  access: {
    read,
    create: (({ req }) => can(req.user, MODULE, 'create')) as Access,
    // Approved entries can never be changed (the rule above also stops the Super Admin).
    update: (({ req }) => (isSuperAdmin(req.user) || can(req.user, MODULE, 'edit') ? { approvalStatus: { not_equals: 'approved' } } : false)) as Access,
    delete: (({ req }) => (isSuperAdmin(req.user) || can(req.user, MODULE, 'delete') ? { approvalStatus: { not_equals: 'approved' } } : false)) as Access,
  },
  hooks: {
    beforeChange: [financeRules],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange, afterApprovalChange],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    {
      name: 'reference',
      type: 'text',
      virtual: true,
      admin: { readOnly: true, position: 'sidebar', description: 'Set automatically after the first save.' },
      hooks: { afterRead: [({ data }) => (data?.id && data?.createdAt ? transactionReference(data.id, data.createdAt) : null)] },
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Entry',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'type', type: 'select', required: true, options: [...TRANSACTION_TYPES], admin: { width: '50%' } },
                {
                  name: 'approvalStatus',
                  label: 'Approval',
                  type: 'select',
                  required: true,
                  defaultValue: 'draft',
                  index: true,
                  options: [...APPROVAL_STATUSES],
                  admin: { width: '50%', description: 'Draft → Submitted → Approved (Super Admin only) or Rejected.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'fundingSource', type: 'relationship', relationTo: 'funding-sources', required: true, index: true, admin: { width: '50%' } },
                { name: 'financialYear', type: 'relationship', relationTo: 'financial-years', required: true, index: true, admin: { width: '50%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                ...moneyFields('amount', 'Amount (₹)', { width: '50%' }),
                { name: 'date', type: 'date', required: true, index: true, admin: { width: '50%', date: { pickerAppearance: 'dayOnly' } } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'voucherNumber', label: 'Voucher / bill number', type: 'text', maxLength: 60, admin: { width: '50%', description: 'Required for funds received and expenditure.' } },
                { name: 'payee', label: 'Paid to (organisation)', type: 'text', maxLength: 160, admin: { width: '50%', description: 'Expenditure only. Organisation name only — published (D7).' } },
              ],
            },
            { name: 'description', type: 'textarea', required: true, localized: true, maxLength: 500 },
            {
              name: 'reversalOf',
              label: 'Reverses entry',
              type: 'relationship',
              relationTo: 'fund-transactions',
              filterOptions: { approvalStatus: { equals: 'approved' }, type: { not_equals: 'reversal' } },
              admin: { condition: (data) => data?.type === 'reversal', description: 'The approved entry this corrects. Its amount, source, year and project are copied.' },
            },
            {
              name: 'notDuplicate',
              label: 'This is not a duplicate',
              type: 'checkbox',
              defaultValue: false,
              access: { read: internal },
              admin: { description: 'Tick only when an entry with the same amount and date really is a separate payment.' },
            },
          ],
        },
        {
          label: 'Project & documents',
          fields: [
            {
              name: 'project',
              type: 'relationship',
              relationTo: 'development-projects',
              index: true,
              admin: { description: 'Required for expenditure; optional for an allocation.' },
            },
            { name: 'documents', type: 'join', collection: 'documents', on: 'transaction' },
          ],
        },
        {
          label: 'Approval details',
          admin: { description: 'Internal: never shown on the public website.' },
          fields: [
            { name: 'rejectionReason', type: 'textarea', maxLength: 1000, access: { read: internal }, admin: { description: 'Required when rejecting.' } },
            { name: 'internalNotes', type: 'textarea', access: { read: internal } },
            {
              type: 'row',
              fields: [
                { name: 'createdBy', type: 'relationship', relationTo: 'users', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '33%' } },
                { name: 'submittedBy', type: 'relationship', relationTo: 'users', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '33%' } },
                { name: 'decidedBy', label: 'Approved / rejected by', type: 'relationship', relationTo: 'users', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '34%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'submittedAt', type: 'date', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '50%' } },
                { name: 'decidedAt', type: 'date', access: serverOnly, admin: { readOnly: true, width: '50%' } },
              ],
            },
          ],
        },
      ],
    },
    // Server-kept helpers.
    { name: 'reversedType', type: 'select', options: TRANSACTION_TYPES.filter((t) => t.value !== 'reversal').map((t) => ({ ...t })), access: serverOnly, admin: { hidden: true } },
    { name: 'voucherKey', type: 'text', index: true, access: { read: internal, ...serverOnly }, admin: { hidden: true } },
  ],
}
