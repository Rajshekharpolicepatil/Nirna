'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { syncNow, type ActionResult } from '@/actions/newsAdmin'

/** Super Admin: run the news collection now (instead of waiting for 6:00 AM). */
export function SyncNowButton() {
  const [result, setResult] = useState<ActionResult | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()
  return (
    <div className="nnm-sync">
      <button
        type="button"
        className="nrd-btn nrd-btn--primary"
        disabled={pending}
        aria-describedby="nnm-sync-note"
        onClick={() =>
          startTransition(async () => {
            const r = await syncNow()
            setResult(r)
            router.refresh()
          })
        }
      >
        {pending ? 'Syncing… (this can take a minute)' : 'Sync Now'}
      </button>
      <span id="nnm-sync-note" className="nnm-sub">
        Runs automatically every day around 6:00 AM (India time).
      </span>
      {result && (
        <p role={result.ok ? 'status' : 'alert'} className={`nrd-notice nrd-notice--${result.ok ? 'ok' : 'error'} nnm-sync-result`}>
          {result.message}
        </p>
      )}
    </div>
  )
}
