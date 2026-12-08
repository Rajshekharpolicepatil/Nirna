import { notFound, redirect } from 'next/navigation'

import {
  changePassword,
  requestDeletion,
  requestEmailChange,
  saveNotificationPreferences,
  updateProfile,
} from '@/actions/residentAccount'
import { accountHref } from '@/auth/paths'
import { getSignedInResident } from '@/auth/residentSession'
import { RESIDENT_NOTIFICATION_TOPICS } from '@/collections/Residents'
import { AccountForm } from '@/components/account/AccountForm'
import {
  accountMessages,
  accountMetadata,
  accountTexts,
  residentUnreadCount,
} from '@/components/account/accountTexts'
import { AccountPanel, ResidentShell } from '@/components/account/ResidentShell'
import { emailCopyTexts } from '@/components/residentServices/data'
import { fill } from '@/email/layout'
import { isLocale } from '@/i18n/config'
import { PASSWORD_MIN } from '@/utilities/accountForms'

export async function generateMetadata({ params }: PageProps<'/[locale]/resident/profile'>) {
  const { locale } = await params
  return isLocale(locale) ? accountMetadata((await accountTexts(locale)).profile?.heading) : {}
}

const TOPIC_LABEL = {
  complaint: 'topicComplaint',
  feedback: 'topicFeedback',
  project: 'topicProject',
  meeting: 'topicMeeting',
  event: 'topicEvent',
  scheme: 'topicScheme',
  announcement: 'topicAnnouncement',
} as const

/** Account settings: details, notification language and topics, email, password, deletion. */
export default async function ResidentProfilePage({
  params,
}: PageProps<'/[locale]/resident/profile'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const resident = await getSignedInResident()
  if (!resident) redirect(accountHref(locale, 'login'))
  const [t, unread, emails] = await Promise.all([accountTexts(locale), residentUnreadCount(resident), emailCopyTexts(locale)])
  const p = t.profile ?? {}
  const n = t.notifications ?? {}
  const del = t.deletion ?? {}
  const messages = accountMessages(t)
  const optional = t.register?.optional ?? ''
  const prefs = (resident.notificationPreferences ?? {}) as Record<
    string,
    boolean | null | undefined
  >
  const pendingEmail = resident.emailChange?.newEmail

  return (
    <ResidentShell
      locale={locale}
      resident={resident}
      t={t}
      active="settings"
      unread={unread}
      title={p.heading ?? ''}
    >
      <div className="grid gap-5 xl:grid-cols-2">
        <AccountPanel heading={p.detailsHeading} id="details">
          <AccountForm
            action={updateProfile}
            fields={[
              {
                name: 'name',
                label: p.name ?? '',
                autoComplete: 'given-name',
                required: true,
                maxLength: 120,
                defaultValue: resident.name,
                rule: 'name',
              },
              {
                name: 'lastName',
                label: p.lastName ?? '',
                autoComplete: 'family-name',
                required: true,
                maxLength: 120,
                defaultValue: resident.lastName ?? '',
                rule: 'lastName',
              },
              {
                name: 'mobile',
                label: p.mobile ?? '',
                type: 'tel',
                autoComplete: 'tel',
                required: true,
                maxLength: 20,
                defaultValue: resident.mobile ?? '',
                rule: 'requiredMobile',
              },
              {
                name: 'ward',
                label: p.ward ?? '',
                maxLength: 60,
                optionalLabel: optional,
                defaultValue: resident.ward ?? '',
                rule: 'ward',
              },
              {
                name: 'preferredLanguage',
                label: p.language ?? '',
                type: 'select',
                help: p.languageHelp ?? undefined,
                defaultValue: resident.preferredLanguage ?? 'kn',
                options: [
                  { label: 'ಕನ್ನಡ', value: 'kn' },
                  { label: 'English', value: 'en' },
                ],
              },
            ]}
            submit={p.save ?? ''}
            submitting={p.saving || p.save || ''}
            messages={messages}
          />
        </AccountPanel>

        <AccountPanel heading={n.preferencesHeading} id="prefs">
          {n.preferencesIntro && (
            <p className="mb-4 text-sm text-ink-muted">{n.preferencesIntro}</p>
          )}
          <AccountForm
            action={saveNotificationPreferences}
            fields={[
              ...RESIDENT_NOTIFICATION_TOPICS.map((topic) => ({
                name: topic,
                label: n[TOPIC_LABEL[topic]] ?? topic,
                type: 'checkbox' as const,
                defaultChecked: prefs[topic] !== false,
              })),
              // Phase 2 (D11): email copies about the resident's own submissions.
              {
                name: 'emailUpdates',
                label: emails.settingLabel ?? 'emailUpdates',
                type: 'checkbox' as const,
                defaultChecked: resident.emailUpdates !== false,
              },
            ]}
            submit={n.savePreferences ?? ''}
            submitting={p.saving || n.savePreferences || ''}
            messages={messages}
            footer={
              n.emergencyAlways ? (
                <p className="text-sm text-ink-muted">{n.emergencyAlways}</p>
              ) : undefined
            }
          />
        </AccountPanel>

        <AccountPanel heading={p.emailHeading} id="email">
          <p className="mb-4 text-sm text-ink">
            {p.currentEmail}: <strong className="break-all">{resident.email}</strong>
          </p>
          {pendingEmail && p.emailPending && (
            <p className="mb-4 rounded-xl bg-accent/15 px-4 py-3 text-sm">
              {fill(p.emailPending, { email: pendingEmail })}
            </p>
          )}
          <AccountForm
            action={requestEmailChange}
            idPrefix="change-email"
            fields={[
              {
                name: 'email',
                label: p.newEmail ?? '',
                type: 'email',
                autoComplete: 'email',
                required: true,
                maxLength: 254,
                rule: 'email',
              },
              {
                name: 'currentPassword',
                label: p.currentPassword ?? '',
                type: 'password',
                autoComplete: 'current-password',
                required: true,
                maxLength: 128,
                rule: 'required',
              },
            ]}
            submit={p.emailButton ?? ''}
            submitting={p.saving || p.emailButton || ''}
            messages={messages}
          />
        </AccountPanel>

        <AccountPanel heading={p.passwordHeading} id="password">
          <AccountForm
            action={changePassword}
            fields={[
              {
                name: 'currentPassword',
                label: p.currentPassword ?? '',
                type: 'password',
                autoComplete: 'current-password',
                required: true,
                maxLength: 128,
                rule: 'required',
              },
              {
                name: 'password',
                label: p.newPassword ?? '',
                type: 'password',
                autoComplete: 'new-password',
                required: true,
                maxLength: 128,
                help: fill(t.register?.passwordHelp ?? '', { min: PASSWORD_MIN }),
                rule: 'newPassword',
              },
              {
                name: 'confirmPassword',
                label: p.confirmPassword ?? '',
                type: 'password',
                autoComplete: 'new-password',
                required: true,
                maxLength: 128,
                rule: 'confirmPassword',
              },
            ]}
            submit={p.passwordButton ?? ''}
            submitting={p.saving || p.passwordButton || ''}
            messages={messages}
          />
        </AccountPanel>

        <div className="xl:col-span-2">
          <AccountPanel heading={del.heading} id="delete" tone="danger">
            {resident.accountStatus === 'deletion-requested' ? (
              <p role="status" className="text-sm">
                {del.pending}
              </p>
            ) : (
              <>
                {del.intro && <p className="mb-4 text-sm text-ink-muted">{del.intro}</p>}
                <AccountForm
                  action={requestDeletion}
                  fields={[
                    { name: 'reason', label: del.reason ?? '', type: 'textarea', maxLength: 1000 },
                  ]}
                  submit={del.button ?? ''}
                  submitting={del.button ?? ''}
                  messages={messages}
                  successText={del.pending ?? ''}
                  confirmText={del.confirm ?? undefined}
                />
              </>
            )}
          </AccountPanel>
        </div>
      </div>
    </ResidentShell>
  )
}
