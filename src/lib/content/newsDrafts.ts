import type { CollectionBeforeChangeHook, CollectionBeforeOperationHook } from 'payload'

/**
 * News with Payload drafts (User Management milestone, Stage U3).
 *
 * The MAIN record stays the live article and its editorial `status` keeps its meaning (only
 * "published" is public; "pending-review" = an import waiting for approval; "deleted" = in the
 * Trash). Payload's drafts flag `_status` follows it:
 *
 * - Saving a draft (Payload's "Save draft") writes a revision only: the live article, its status and
 *   the public site are untouched until someone with Publish publishes it.
 * - Payload's Publish button (`_status` → published) sets status "published"; Unpublish sets
 *   "unpublished" (or keeps a non-public status the article already had).
 * - Everything else that sets `status` directly (the news import, reporters' and staff tools, the
 *   Trash, restoring) keeps working: `_status` is derived from `status` at the end of every
 *   non-draft save.
 */

/** Is this save a draft revision (Payload's "Save draft", `draft: true` without publishing)? */
const beforeOperation: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'create' || operation === 'update') {
    req.context.savingDraft = Boolean(args.draft) && (args.data as { _status?: string } | undefined)?._status !== 'published'
  }
  return args
}

/** First: what the Publish / Unpublish buttons ask for becomes the editorial status. */
const fromPublishButtons: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (req.context.savingDraft) return data
  const was = (originalDoc?._status as string | undefined) ?? 'draft'
  if (data._status === undefined || data._status === was) return data
  if (data._status === 'published') {
    data.status = 'published'
  } else if (!data.status || data.status === 'published') {
    data.status = 'unpublished'
  }
  return data
}

/** Last: the drafts flag always matches the live article's status; publishing settles any review. */
const keepDraftFlagInStep: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (req.context.savingDraft) return data
  const status = (data.status ?? originalDoc?.status) as string | undefined
  data._status = status === 'published' ? 'published' : 'draft'
  if (data._status === 'published') {
    Object.assign(data, { reviewStatus: 'none', reviewRequestNote: null, reviewSubmittedBy: null, reviewSubmittedAt: null })
  }
  return data
}

export const newsDrafts = { beforeOperation, fromPublishButtons, keepDraftFlagInStep }
