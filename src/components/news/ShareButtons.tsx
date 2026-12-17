'use client'

import { useEffect, useState } from 'react'

import { WhatsApp } from '@/components/icons/brand/WhatsApp'
import { Icon } from '@/components/shared/Icon'

/** Share an article: the phone's share sheet when available, WhatsApp, or copy the link. */
export function ShareButtons({
  url,
  title,
  labels,
}: {
  url: string
  title: string
  labels: { share: string; copy: string; copied: string; whatsapp: string }
}) {
  const [copied, setCopied] = useState(false)
  // Known only in the browser: decide after the first render so server and browser HTML match.
  const [canShare, setCanShare] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability, read once
    setCanShare('share' in navigator)
  }, [])

  const share = async () => {
    try {
      await navigator.share({ title, url })
    } catch {
      // Cancelled by the visitor: nothing to do.
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard not available (old browser / permissions).
    }
  }
  const btn =
    'inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink hover:border-primary hover:text-primary'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-ink-muted">{labels.share}</span>
      {canShare && (
        <button type="button" onClick={share} className={btn}>
          <Icon name="arrowRight" className="size-4" />
          {labels.share}
        </button>
      )}
      <a
        className={btn}
        href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <WhatsApp width={24} height={24} aria-hidden />
        {labels.whatsapp}
      </a>
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  )
}
