'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  DISMISSED_KEY,
  EARLY_EVENT_KEY,
  EARLY_READY_EVENT,
  isSnoozed,
  LAST_PAGE_KEY,
  PAGES_KEY,
  promptMode,
  type InstallEvent,
  type InstallMode,
  type PromptSettings,
} from './rules'
import type { InstallTexts } from './texts'
import { SHOWN_THIS_VISIT_KEY } from '@/components/corrections/contact'

/** Wait this long on a page before showing the card. */
const SHOW_DELAY_MS = 1200

type EarlyWindow = Window & { [EARLY_EVENT_KEY]?: InstallEvent | null }

const read = (storage: () => Storage, key: string) => {
  try {
    return storage().getItem(key)
  } catch {
    return null // Storage blocked (e.g. Safari private mode).
  }
}
const write = (storage: () => Storage, key: string, value: string) => {
  try {
    storage().setItem(key, value)
  } catch {
    // Storage blocked: the popup may show again next visit.
  }
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** The iPhone Share icon (a box with an arrow up), inline. */
function ShareIcon({ label }: { label: string }) {
  return (
    <svg
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      viewBox="0 0 24 24"
      className="mx-0.5 inline size-4 align-[-2px] text-primary"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  )
}

/** The iPhone text, with `{share}` replaced by the Share icon. */
function IosSteps({ text, shareLabel }: { text: string; shareLabel: string }) {
  const [before, ...rest] = text.split('{share}')
  return (
    <>
      {before}
      {rest.length > 0 && <ShareIcon label={shareLabel} />}
      {rest.join('')}
    </>
  )
}

/**
 * "Get the app" card: an Install button where the browser can install (Chrome, Edge, Samsung
 * Internet), the Add to Home Screen steps on iPhone and iPad Safari. When it shows is decided in
 * ./rules.ts from Site Settings (on/off, from which page, snooze days). Words come from Site
 * Settings › Install as app.
 *
 * It slides in (not with reduced motion) without taking focus; Escape or × closes it, and focus
 * goes back to where it was before the visitor moved into the card.
 */
export function InstallPrompt({
  settings,
  texts,
}: {
  settings: PromptSettings
  texts: InstallTexts
}) {
  const pathname = usePathname()
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)
  const [mode, setMode] = useState<InstallMode | null>(null)
  const pages = useRef(0)
  const cardRef = useRef<HTMLElement>(null)
  const focusBefore = useRef<HTMLElement | null>(null)

  // Count pages viewed this visit. The same page again (a reload, or React's double run in
  // development) doesn't count.
  useEffect(() => {
    const counted = Number(read(() => sessionStorage, PAGES_KEY) ?? 0)
    const isNew = read(() => sessionStorage, LAST_PAGE_KEY) !== pathname
    const next = isNew ? counted + 1 : Math.max(counted, 1)
    write(() => sessionStorage, PAGES_KEY, String(next))
    write(() => sessionStorage, LAST_PAGE_KEY, pathname)
    pages.current = next
  }, [pathname])

  // Pick up the install event, including one the layout's inline script caught before React ran.
  useEffect(() => {
    const w = window as EarlyWindow
    const take = () => {
      if (w[EARLY_EVENT_KEY]) setInstallEvent(w[EARLY_EVENT_KEY] ?? null)
    }
    const onInstalled = () => {
      w[EARLY_EVENT_KEY] = null
      setInstallEvent(null)
      setMode(null)
    }
    take()
    window.addEventListener(EARLY_READY_EVENT, take)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener(EARLY_READY_EVENT, take)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // Decide shortly after each page shows, so the card never jumps in while the page is loading.
  useEffect(() => {
    if (mode) return
    const timer = window.setTimeout(() => {
      // Never on the same visit as the corrections notice: one popup at a time.
      if (read(() => sessionStorage, SHOWN_THIS_VISIT_KEY)) return
      const next = promptMode({
        settings,
        installed: isInstalled(),
        snoozed: isSnoozed(
          Number(read(() => localStorage, DISMISSED_KEY)) || null,
          Date.now(),
          settings.snoozeDays,
        ),
        pages: pages.current,
        hasInstallEvent: Boolean(installEvent),
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
      })
      // Every word must be set in Site Settings; otherwise stay hidden rather than show blanks.
      const words = next === 'install' ? texts.installText && texts.installButton : texts.iosText
      if (next && texts.heading && texts.laterButton && words) setMode(next)
    }, SHOW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [pathname, installEvent, mode, settings, texts])

  const close = useCallback(() => {
    const hadFocus = cardRef.current?.contains(document.activeElement)
    setMode(null)
    if (hadFocus) focusBefore.current?.focus()
  }, [])

  const snooze = useCallback(() => {
    write(() => localStorage, DISMISSED_KEY, String(Date.now()))
    close()
  }, [close])

  if (!mode) return null

  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const { outcome } = await installEvent.userChoice
    // The event can be used once; Chrome sends a new one if it's still installable.
    ;(window as EarlyWindow)[EARLY_EVENT_KEY] = null
    setInstallEvent(null)
    if (outcome === 'accepted') close()
    else snooze()
  }

  return (
    <section
      ref={cardRef}
      aria-labelledby="pwa-install-heading"
      data-pwa-install={mode}
      onFocus={(event) => {
        const from = event.relatedTarget as HTMLElement | null
        if (from && !cardRef.current?.contains(from)) focusBefore.current = from
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') snooze()
      }}
      className="pwa-slide-in fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+var(--sticky-bar-height,0px)+0.75rem)] z-40 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-ink shadow-xl sm:inset-x-auto sm:right-6 sm:bottom-[calc(var(--sticky-bar-height,0px)+1.5rem)] sm:mx-0 sm:w-[26rem]"
    >
      {/* A static file: the image optimiser only takes CMS photos. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-192.png"
        alt=""
        width={48}
        height={48}
        className="size-12 shrink-0 rounded-xl shadow-sm"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="pwa-install-heading" className="leading-snug font-semibold text-primary">
          {texts.heading}
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          {mode === 'install' ? (
            texts.installText
          ) : (
            <IosSteps text={texts.iosText} shareLabel={texts.shareLabel} />
          )}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {mode === 'install' && (
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {texts.installButton}
            </button>
          )}
          <button
            type="button"
            onClick={snooze}
            className="min-h-10 rounded-full px-4 text-sm font-semibold text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {texts.laterButton}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={snooze}
        aria-label={texts.closeLabel || texts.laterButton}
        className="-m-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-primary-soft hover:text-primary focus-visible:outline-2 focus-visible:outline-accent"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </section>
  )
}
