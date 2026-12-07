'use client'

import { ConfirmationModal, PopupList, toast, useAuth, useDocumentInfo, useFormFields, useModal } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import {
  type AccountActionResult,
  resendInvitationAction,
  resendVerificationAction,
  sendPasswordResetAction,
  signOutEverywhereAction,
} from '@/actions/accountAdmin'

import { ApplyPresetMenuItem } from './ApplyPresetMenuItem'

const RESET_MODAL = 'account-send-password-reset'
const SIGN_OUT_MODAL = 'account-sign-out-everywhere'

/**
 * Account actions in Payload's own "⋮" document menu (Users and Residents, Super Admin only):
 * resend invitation / verification email, send a password-reset email, sign out everywhere.
 * Payload's menu buttons, confirmation dialogs and toast messages; every action is checked again
 * on the server (an active Super Admin must be asking).
 */
export function AccountMenuItems() {
  const { user } = useAuth()
  const { id, collectionSlug } = useDocumentInfo()
  const status = useFormFields(([fields]) => fields.accountStatus?.value as string | undefined)
  const verified = useFormFields(([fields]) => fields._verified?.value as boolean | undefined)
  const { openModal } = useModal()
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  const isSuperAdmin = (user as { role?: string } | null)?.role === 'super-admin'
  if (!id || !isSuperAdmin || (collectionSlug !== 'users' && collectionSlug !== 'residents')) return null
  const collection = collectionSlug
  const accountId = Number(id)

  const run = (action: () => Promise<AccountActionResult>) =>
    new Promise<void>((resolve) =>
      startTransition(async () => {
        const result = await action()
        if (result.ok) {
          toast.success(result.message)
          router.refresh()
        } else toast.error(result.message)
        resolve()
      }),
    )

  return (
    <>
      {collection === 'users' && <ApplyPresetMenuItem accountId={accountId} disabled={pending} />}
      {collection === 'users' && status === 'invited' && (
        <PopupList.Button disabled={pending} onClick={() => void run(() => resendInvitationAction(accountId))}>
          Resend invitation
        </PopupList.Button>
      )}
      {collection === 'residents' && verified === false && (
        <PopupList.Button disabled={pending} onClick={() => void run(() => resendVerificationAction(accountId))}>
          Resend verification email
        </PopupList.Button>
      )}
      <PopupList.Button disabled={pending} onClick={() => openModal(RESET_MODAL)}>
        Send password-reset email
      </PopupList.Button>
      <PopupList.Button disabled={pending} onClick={() => openModal(SIGN_OUT_MODAL)}>
        Sign out everywhere
      </PopupList.Button>
      <ConfirmationModal
        modalSlug={RESET_MODAL}
        heading="Send a password-reset email?"
        body="This person receives a link to choose a new password. Nobody, including you, sees the password."
        confirmLabel="Send email"
        confirmingLabel="Sending…"
        onConfirm={() => run(() => sendPasswordResetAction(collection, accountId))}
      />
      <ConfirmationModal
        modalSlug={SIGN_OUT_MODAL}
        heading="Sign out everywhere?"
        body="Every session of this account ends at once, on every device. They must sign in again."
        confirmLabel="Sign out everywhere"
        confirmingLabel="Signing out…"
        onConfirm={() => run(() => signOutEverywhereAction(collection, accountId))}
      />
    </>
  )
}
