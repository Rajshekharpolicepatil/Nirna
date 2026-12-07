'use client'

import { Button, PublishButton, toast, useAuth, useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { submitForReviewAction } from '@/actions/contentReview'
import { can } from '@/access/permissions'
import { contentEntry } from '@/lib/content/registry'

/**
 * The Publish button of website content (User Management spec §4). People who may publish get
 * Payload's own Publish button, unchanged. Everyone else gets "Submit for review": save your draft
 * first (Payload's Save draft button), then submit — the live page stays as it is until the Super
 * Admin publishes. The server checks everything again (actions/contentReview.ts).
 */
export function ReviewPublishButton() {
  const { user } = useAuth()
  const { id, collectionSlug, savedDocumentData } = useDocumentInfo()
  const modified = useFormModified()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const entry = contentEntry(collectionSlug ?? '')
  // News Reporters publish their own articles (their fixed News rules, checked on the server).
  const reporter = (user as { role?: string } | null)?.role === 'reporter'
  if (!entry || reporter || can(user, entry.module, 'publish')) return <PublishButton />
  if (!id) return null // a new record: Save draft first

  const status = savedDocumentData?.reviewStatus as string | undefined
  const waiting = status === 'pending'

  return (
    <Button
      buttonStyle="primary"
      size="medium"
      disabled={pending || modified || waiting}
      tooltip={modified ? 'Save your draft first' : waiting ? 'Already waiting for review' : undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await submitForReviewAction(collectionSlug!, Number(id))
          if (result.ok) {
            toast.success(result.message)
            router.refresh()
          } else toast.error(result.message)
        })
      }
    >
      {waiting ? 'Waiting for review' : 'Submit for review'}
    </Button>
  )
}
