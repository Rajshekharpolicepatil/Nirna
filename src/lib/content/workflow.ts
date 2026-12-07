import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type Field,
  type FieldAccess,
  type PayloadRequest,
} from 'payload'

import { can, type ModuleKey } from '@/access/permissions'
import { isSuperAdmin, isStaff } from '@/access/roles'

import { AUTHORED_NEWS, CONTENT_COLLECTIONS, CONTENT_STATES, type ContentState, contentEntry, isIndexed } from './registry'

/**
 * The shared authoring workflow for website content (User Management spec §4, §5), added to each
 * content collection with `withContentWorkflow`:
 *
 * - Review: people without Publish save drafts and "Submit for review"; the Super Admin publishes
 *   or "Requests changes" with a note. Payload's drafts keep the live page unchanged until a
 *   revision is published. The review state is stored on the version, set only by the server.
 * - Trash: Payload's own Trash (`trash: true`). Rules in access/permissions.ts (trashOnlyDelete,
 *   publishGuard); trashed records are never public (Payload leaves them out of every query).
 * - Content Management: every save keeps one `content-index` row up to date.
 */

const internal: FieldAccess = ({ req }) => isSuperAdmin(req.user) || isStaff(req.user)
const serverOnly: FieldAccess = () => false
/** Staff and the Super Admin read the review state; only the server sets it. */
const reviewAccess = { read: internal, create: serverOnly, update: serverOnly }

/** The review state's fields (all set by the server). */
export const REVIEW_FIELDS = ['reviewStatus', 'reviewRequestNote', 'reviewSubmittedBy', 'reviewSubmittedAt'] as const

const submitted = (data: Record<string, unknown> | undefined) => Boolean(data?.reviewStatus) && data?.reviewStatus !== 'none'

/**
 * The review state, as plain fields in the sidebar, shown once something was submitted. Plain
 * top-level fields on purpose: in this admin, fields inside a sidebar group or collapsible are not
 * rendered (seen with the existing "Verification" and "Last status change" sections too). A fresh
 * set per collection (Payload prepares field definitions in place, so they must not be shared).
 */
export const reviewFields = (): Field[] => [
  {
    name: 'reviewStatus',
    label: 'Review',
    type: 'select',
    defaultValue: 'none',
    options: [
      { label: 'Not submitted', value: 'none' },
      { label: 'Pending review', value: 'pending' },
      { label: 'Changes requested', value: 'changes-requested' },
    ],
    access: reviewAccess,
    admin: { position: 'sidebar', readOnly: true, condition: (data) => submitted(data) },
  },
  {
    name: 'reviewRequestNote',
    label: 'Changes requested',
    type: 'textarea',
    maxLength: 1000,
    access: reviewAccess,
    admin: { position: 'sidebar', readOnly: true, condition: (data) => data?.reviewStatus === 'changes-requested' },
  },
  {
    name: 'reviewSubmittedBy',
    label: 'Submitted for review by',
    type: 'relationship',
    relationTo: 'users',
    access: reviewAccess,
    admin: { position: 'sidebar', readOnly: true, condition: (data) => submitted(data) },
  },
  {
    name: 'reviewSubmittedAt',
    label: 'Submitted for review',
    type: 'date',
    access: reviewAccess,
    admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, condition: (data) => submitted(data) },
  },
]

type Doc = Record<string, unknown> & { id: number | string }
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id?: number }).id : v) as number | undefined

/** Where this record stands (its latest version). Whether a published version is live is kept apart. */
export function contentState(doc: Doc): ContentState {
  if (doc.deletedAt) return 'trashed'
  const review = doc.reviewStatus
  if (review === 'pending') return 'pending'
  if (review === 'changes-requested') return 'changes-requested'
  return doc._status === 'published' ? 'published' : 'draft'
}

/** Is a published version of this record on the website (whatever the latest draft is)? */
async function liveNow(req: PayloadRequest, slug: string, id: number | string): Promise<boolean> {
  // The main table always holds the published version while a newer draft waits in the versions.
  const row = await req.payload.db.findOne<{ id: number | string; _status?: string; deletedAt?: string | null }>({
    collection: slug as never,
    where: { id: { equals: id } },
    req,
  })
  return row?._status === 'published' && !row.deletedAt
}

/**
 * The record's title in the language of this save, or else in whichever language has one (titles
 * are localized; a record may so far have only an English or only a Kannada name).
 */
async function titleInAnyLanguage(req: PayloadRequest, slug: string, field: string, doc: Doc): Promise<string | null> {
  const here = doc[field]
  if (typeof here === 'string' && here) return here
  const all = (await req.payload.findByID({
    collection: slug as never,
    id: doc.id,
    locale: 'all',
    draft: true,
    depth: 0,
    overrideAccess: true,
    trash: true,
    req,
    disableErrors: true,
  })) as Record<string, unknown> | null
  const values = all?.[field]
  if (typeof values === 'string') return values || null
  const found = Object.values((values ?? {}) as Record<string, unknown>).find((v) => typeof v === 'string' && v)
  return (found as string | undefined) ?? null
}

/** Keep this record's Content Management row up to date. Never blocks the save itself. */
export async function syncContentIndex(req: PayloadRequest, slug: string, doc: Doc): Promise<void> {
  const entry = contentEntry(slug)
  if (!entry) return
  try {
    // Imported news is not managed here (its own approval in News): no row, and drop any old one.
    if (!isIndexed(slug, doc)) {
      await req.payload.delete({ collection: 'content-index', where: { key: { equals: `${slug}:${doc.id}` } }, overrideAccess: true, req })
      return
    }
    const isLive = await liveNow(req, slug, doc.id)
    const state = contentState(doc)
    const data = {
      title: (await titleInAnyLanguage(req, slug, entry.titleField, doc)) ?? `${entry.label} #${doc.id}`,
      contentType: slug,
      doc: { relationTo: slug, value: doc.id },
      key: `${slug}:${doc.id}`,
      state,
      stateOrder: CONTENT_STATES.find((s) => s.value === state)!.order,
      isLive,
      reviewNote: state === 'changes-requested' ? ((doc.reviewRequestNote as string | null | undefined) ?? null) : null,
      submittedBy: state === 'pending' || state === 'changes-requested' ? (idOf(doc.reviewSubmittedBy) ?? null) : null,
      lastChangedBy: req.user?.collection === 'users' ? req.user.id : null,
      lastChangedAt: new Date().toISOString(),
    }
    const existing = await req.payload.find({
      collection: 'content-index',
      where: { key: { equals: data.key } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })
    if (existing.docs[0]) {
      await req.payload.update({ collection: 'content-index', id: existing.docs[0].id, data: data as never, overrideAccess: true, req })
    } else {
      await req.payload.create({ collection: 'content-index', data: data as never, overrideAccess: true, req })
    }
  } catch (err) {
    req.payload.logger.error({ err, collection: slug, id: doc.id }, 'Content Management row could not be updated')
  }
}

/**
 * Fill or refresh Content Management for ALL existing content (the milestone migration; safe to run
 * again any time — it only rewrites the index, never the content). Returns the number of records.
 */
export async function rebuildContentIndex(req: PayloadRequest): Promise<number> {
  let count = 0
  for (const { slug } of CONTENT_COLLECTIONS) {
    let page = 1
    for (;;) {
      // The latest version of each record (a waiting draft, if there is one).
      const result = await req.payload.find({
        collection: slug,
        draft: true,
        depth: 0,
        limit: 100,
        page,
        overrideAccess: true,
        req,
        // Only news written on this site (imported news is not managed here).
        ...(slug === 'news' ? { where: { newsOrigin: { in: [...AUTHORED_NEWS] } } } : {}),
      })
      for (const doc of result.docs) {
        await syncContentIndex(req, slug, doc as unknown as Doc)
        count++
      }
      if (!result.hasNextPage) break
      page++
    }
  }
  return count
}

const afterChange =
  (slug: string): CollectionAfterChangeHook =>
  async ({ doc, req }) => {
    await syncContentIndex(req, slug, doc as Doc)
    return doc
  }

const afterDelete =
  (slug: string): CollectionAfterDeleteHook =>
  async ({ doc, req }) => {
    await req.payload
      .delete({ collection: 'content-index', where: { key: { equals: `${slug}:${doc.id}` } }, overrideAccess: true, req })
      .catch((err) => req.payload.logger.error({ err }, 'Content Management row could not be removed'))
    return doc
  }

/** Saves that only move a record to / from the Trash or change its review state. */
const WORKFLOW_ONLY = new Set(['deletedAt', ...REVIEW_FIELDS, 'updatedAt', 'createdAt', 'id'])
const changesOnlyWorkflow = (data: Record<string, unknown>, original: Record<string, unknown> | undefined) =>
  Boolean(original) &&
  Object.keys(data).every((key) => WORKFLOW_ONLY.has(key) || JSON.stringify(data[key] ?? null) === JSON.stringify(original![key] ?? null))

/**
 * Runs first on every save of a content record (spec §5):
 * - Restoring from the Trash: Super Admin only.
 * - Moving to the Trash: Delete in this module (access already limited it to their records), and
 *   nothing else may change on the way.
 * A save that only moves to / from the Trash or changes the review state then skips the
 * collection's own rules (dates, status moves…): it does not touch the content they check.
 */
const trashAndReviewGuard =
  (module: ModuleKey): CollectionBeforeChangeHook =>
  ({ data, originalDoc, operation, req }) => {
    if (operation !== 'update') return data
    const trashing = Boolean(data.deletedAt) && !originalDoc?.deletedAt
    const restoring = Boolean(originalDoc?.deletedAt) && data.deletedAt === null
    const superAdmin = isSuperAdmin(req.user)
    if (restoring && !superAdmin && req.user) {
      throw new APIError('Only the Super Admin can restore records from the Trash.', 403, undefined, true)
    }
    const onlyWorkflow = changesOnlyWorkflow(data, originalDoc)
    if (trashing && !superAdmin && req.user) {
      if (!can(req.user, module, 'delete')) throw new APIError('You cannot delete records here.', 403, undefined, true)
      if (!onlyWorkflow) throw new APIError('You can move this record to the Trash, but not change it at the same time.', 403, undefined, true)
    }
    req.context.workflowOnly = onlyWorkflow
    return data
  }

/** The collection's own rules, skipped for Trash / review-only saves (see above). */
const unlessWorkflowOnly =
  (hook: CollectionBeforeChangeHook): CollectionBeforeChangeHook =>
  (args) =>
    args.req.context.workflowOnly ? args.data : hook(args)

/**
 * Add the workflow to a content collection: Trash, review fields, Content Management hooks, the
 * "Submit for review" button (shown instead of Publish to people without Publish) and the Super
 * Admin's "Request changes" in the ⋮ menu.
 *
 * `ownTrash`: the collection already handles the Trash itself (News: its rules for reporters and
 * staff, and its status kept in step) — then only the review and Content Management parts are added.
 */
export function withContentWorkflow(config: CollectionConfig, { ownTrash = false }: { ownTrash?: boolean } = {}): CollectionConfig {
  const slug = config.slug
  const entry = contentEntry(slug)
  if (!entry) throw new Error(`${slug} is not listed in lib/content/registry.ts`)
  const edit = config.admin?.components?.edit ?? {}
  return {
    ...config,
    trash: true,
    admin: {
      ...config.admin,
      components: {
        ...config.admin?.components,
        edit: {
          ...edit,
          PublishButton: '/components/admin/content/ReviewPublishButton#ReviewPublishButton',
          editMenuItems: [...(edit.editMenuItems ?? []), '/components/admin/content/RequestChangesMenuItem#RequestChangesMenuItem'],
        },
      },
    },
    hooks: {
      ...config.hooks,
      beforeChange: ownTrash
        ? (config.hooks?.beforeChange ?? [])
        : [trashAndReviewGuard(entry.module), ...(config.hooks?.beforeChange ?? []).map(unlessWorkflowOnly)],
      afterChange: [...(config.hooks?.afterChange ?? []), afterChange(slug)],
      afterDelete: [...(config.hooks?.afterDelete ?? []), afterDelete(slug)],
    },
    fields: [...config.fields, ...reviewFields()],
  }
}
