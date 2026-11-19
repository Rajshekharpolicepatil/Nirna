'use client'

import { Button, toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { syncNow } from '@/actions/newsAdmin'

/**
 * "Sync now" above the News Sources and Sync History lists (Payload's `beforeListTable` slot):
 * collect from every enabled source immediately instead of waiting for the daily run. Payload's
 * own Button and toast messages; the server action re-checks that the Super Admin is asking.
 */
export function SyncNowButton() {
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  const run = () =>
    startTransition(async () => {
      const result = await syncNow()
      if (result.ok) toast.success(result.message)
      else toast.error(result.message)
      router.refresh()
    })
  return (
    <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--base) / 2)', marginBottom: 'var(--base)' }}>
      <Button buttonStyle="secondary" size="small" margin={false} disabled={pending} onClick={run}>
        {pending ? 'Syncing… (this can take a minute)' : 'Sync now'}
      </Button>
      <span style={{ color: 'var(--theme-elevation-500)' }}>
        News is also collected automatically every day around 6:00 AM (India time).
      </span>
    </div>
  )
}
