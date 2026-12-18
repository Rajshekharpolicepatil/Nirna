'use client'

import { useRef, useState } from 'react'

import { Facebook } from '@/components/icons/brand/Facebook'
import { Icon } from '@/components/shared/Icon'
import { whatsappLink, WhatsAppButton } from '@/components/shared/WhatsAppButton'

export type ShareLabels = { share: string; copy: string; copied: string; whatsapp: string }

/** Long Kannada titles make WhatsApp messages hard to read: keep the first ~120 characters. */
const MAX_TITLE = 120
const shorten = (s: string) =>
  s.length > MAX_TITLE ? `${s.slice(0, MAX_TITLE - 1).trimEnd()}…` : s

/**
 * Share a page (announcements, meetings, projects, places, facilities, events, Village Updates).
 * Phones (touch screens): one big Share button that opens the phone's own share menu, with
 * WhatsApp and Copy link below as back-ups. Computers: WhatsApp, Facebook and Copy link.
 * The layout is chosen with CSS (pointer type), so the page does not jump after loading.
 */
export function ShareBar({
  url,
  title,
  detail,
  siteName,
  labels,
}: {
  url: string
  /** Can be empty when the page has no title in this language yet. */
  title?: string | null
  /** One short extra line for the message, e.g. the date or the place. */
  detail?: string | null
  siteName?: string | null
  labels: ShareLabels
}) {
  const [copied, setCopied] = useState(false)
  const [showLink, setShowLink] = useState(false)
  const linkBox = useRef<HTMLInputElement>(null)

  const lines = [shorten((title ?? '').trim()), detail?.trim(), siteName?.trim()].filter(
    Boolean,
  ) as string[]
  const message = `${lines.join('\n')}\n${url}`

  const share = async () => {
    if (typeof navigator.share !== 'function') {
      window.open(whatsappLink(message), '_blank', 'noopener,noreferrer')
      return
    }
    try {
      await navigator.share({ title: title ?? '', text: lines.join('\n'), url })
    } catch {
      // Closed by the visitor: nothing to do.
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Old phone or blocked clipboard: show the link so it can be pressed and held to copy.
      setShowLink(true)
      requestAnimationFrame(() => linkBox.current?.select())
    }
  }

  const btn =
    'h-11 min-w-0 flex-auto items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap shadow-sm focus-visible:outline-2 focus-visible:outline-primary'

  if (!labels.share && !labels.whatsapp && !labels.copy) return null

  return (
    <div className="flex flex-col gap-2">
      {labels.share && (
        <button
          type="button"
          onClick={share}
          className="hidden h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-base font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:inline-flex"
        >
          <Icon name="share" className="size-5" />
          {labels.share}
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        {labels.whatsapp && (
          <WhatsAppButton
            label={labels.whatsapp}
            href={whatsappLink(message)}
            className="min-w-0 flex-auto"
          />
        )}
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btn} hidden border-border bg-surface text-ink hover:border-primary pointer-fine:inline-flex`}
        >
          <Facebook width={22} height={22} aria-hidden />
          Facebook
        </a>
        {labels.copy && (
          <button
            type="button"
            onClick={copy}
            aria-live="polite"
            className={`${btn} inline-flex ${
              copied
                ? 'border-transparent bg-primary-soft text-primary'
                : 'border-border bg-surface text-ink hover:border-primary'
            }`}
          >
            <Icon name={copied ? 'check' : 'link'} className="size-5 shrink-0" />
            <span className="truncate">{copied ? labels.copied || labels.copy : labels.copy}</span>
          </button>
        )}
      </div>
      {showLink && (
        <input
          ref={linkBox}
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={labels.copy}
          className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink"
        />
      )}
    </div>
  )
}
