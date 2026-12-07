'use client'

import { ConfirmationModal, PopupList, TextareaInput, toast, useAuth, useDocumentInfo, useModal } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { requestChangesAction } from '@/actions/contentReview'

const MODAL = 'content-request-changes'

/**
 * "Request changes" in the ⋮ menu of website content waiting for review (Super Admin, spec §4).
 * The note goes to the person who submitted it; the live page is not touched. Payload's own menu
 * button, confirmation dialog, textarea and toast.
 */
export function RequestChangesMenuItem() {
  const { user } = useAuth()
  const { id, collectionSlug, savedDocumentData } = useDocumentInfo()
  const { openModal } = useModal()
  const router = useRouter()
  const [note, setNote] = useState('')

  const isSuperAdmin = (user as { role?: string } | null)?.role === 'super-admin'
  const status = savedDocumentData?.reviewStatus as string | undefined
  if (!id || !collectionSlug || !isSuperAdmin || status !== 'pending') return null

  return (
    <>
      <PopupList.Button onClick={() => openModal(MODAL)}>Request changes</PopupList.Button>
      <ConfirmationModal
        modalSlug={MODAL}
        heading="Request changes"
        body={
          <div>
            <p>Say what needs to change. The person who submitted it is notified; the live page stays as it is.</p>
            <TextareaInput
              path="requestChangesNote"
              label="What needs to change"
              required
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        }
        confirmLabel="Send back"
        confirmingLabel="Sending…"
        onConfirm={async () => {
          const result = await requestChangesAction(collectionSlug, Number(id), note)
          if (result.ok) {
            toast.success(result.message)
            setNote('')
            router.refresh()
          } else toast.error(result.message)
        }}
      />
    </>
  )
}
