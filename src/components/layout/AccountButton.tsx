'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { Icon } from '@/components/shared/Icon'

import { refreshResidentStatus, useResidentStatus } from './residentStatus'

type AccountLink = { href: string; label: string }

/** The resident sign-in button's links and labels (Header → "Resident sign-in button"). */
export type AccountLinks = {
  signIn: AccountLink
  register: AccountLink | null
  myAccount: AccountLink
  /** "{count} unread notices", read aloud next to the number. */
  unreadLabel: string
}

/** Red count of unread notices; the number is also read aloud in words. */
export function UnreadBadge({
  count,
  label,
  className = '',
}: {
  count: number
  label: string
  className?: string
}) {
  if (count <= 0) return null
  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-700 px-1.5 text-[11px] leading-none font-bold text-white ${className}`}
    >
      <span aria-hidden>{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{label.replace('{count}', String(count))}</span>
    </span>
  )
}

/**
 * Header button: "Sign in" for visitors, "My account" (with the unread count) for a signed-in
 * resident. Icon-only (the words are still read aloud) on phones, and between 1024 and 1279 px
 * where the full menu leaves no room for the words; left out below 360 px (very small phones),
 * where the phone menu's full buttons are the way in.
 */
export function AccountButton({ links }: { links: AccountLinks }) {
  const pathname = usePathname()
  const { signedIn, unread } = useResidentStatus()

  // Check again on every page change and when the person comes back to the tab.
  useEffect(() => {
    refreshResidentStatus()
  }, [pathname])
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refreshResidentStatus()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const target = signedIn ? links.myAccount : links.signIn
  const current =
    pathname === target.href ||
    (signedIn && pathname?.startsWith(`${target.href.replace(/\/dashboard$/, '')}/`))
  return (
    <Link
      href={target.href}
      aria-current={current ? 'page' : undefined}
      aria-label={
        signedIn && unread > 0
          ? `${target.label}, ${links.unreadLabel.replace('{count}', String(unread))}`
          : undefined
      }
      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border text-sm font-semibold whitespace-nowrap transition-colors max-[359px]:hidden max-sm:h-8 max-sm:w-8 max-sm:justify-center sm:px-3.5 lg:max-xl:w-9 lg:max-xl:justify-center lg:max-xl:px-0 ${
        signedIn
          ? 'border-primary/30 bg-primary-soft text-primary hover:border-primary'
          : 'border-accent bg-accent text-accent-foreground hover:border-accent-hover hover:bg-accent-hover'
      }`}
    >
      <Icon name={signedIn ? 'account' : 'user'} className="size-5 shrink-0" />
      <span className="max-sm:sr-only lg:max-xl:sr-only">{target.label}</span>
      {signedIn && (
        <UnreadBadge
          count={unread}
          label={links.unreadLabel}
          className="max-sm:absolute max-sm:-top-1.5 max-sm:-right-1.5 lg:max-xl:absolute lg:max-xl:-top-1.5 lg:max-xl:-right-1.5"
        />
      )}
    </Link>
  )
}

/** The same choice as full-width buttons at the end of the phone menu. */
export function AccountMenuButtons({
  links,
  onNavigate,
}: {
  links: AccountLinks
  onNavigate: () => void
}) {
  const { signedIn, unread } = useResidentStatus()
  const base =
    'flex h-12 items-center justify-center gap-2 rounded-full px-4 text-base font-semibold'
  if (signedIn) {
    return (
      <Link
        href={links.myAccount.href}
        onClick={onNavigate}
        className={`${base} border border-primary/30 bg-primary-soft text-primary`}
      >
        <Icon name="account" className="size-5" />
        {links.myAccount.label}
        <UnreadBadge count={unread} label={links.unreadLabel} />
      </Link>
    )
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Link
        href={links.signIn.href}
        onClick={onNavigate}
        className={`${base} bg-accent text-accent-foreground hover:bg-accent-hover`}
      >
        <Icon name="user" className="size-5" />
        {links.signIn.label}
      </Link>
      {links.register && (
        <Link
          href={links.register.href}
          onClick={onNavigate}
          className={`${base} border border-primary text-primary hover:bg-primary-soft`}
        >
          {links.register.label}
        </Link>
      )}
    </div>
  )
}
