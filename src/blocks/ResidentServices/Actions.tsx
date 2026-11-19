'use client'

import Link from 'next/link'
import { useEffect } from 'react'

import { refreshResidentStatus, useResidentStatus } from '@/components/layout/residentStatus'

type Action = { href: string; label: string } | null

/** Create account + Sign in for visitors; one "Open my account" button for signed-in residents. */
export function ResidentServicesActions({
  register,
  signIn,
  account,
}: {
  register: Action
  signIn: Action
  account: Action
}) {
  const { signedIn } = useResidentStatus()
  useEffect(() => {
    refreshResidentStatus()
  }, [])
  const base =
    'inline-flex h-12 items-center justify-center rounded-full px-6 text-base font-semibold transition-colors'
  if (signedIn && account) {
    return (
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={account.href}
          className={`${base} bg-primary text-primary-foreground hover:bg-primary-hover`}
        >
          {account.label}
        </Link>
      </div>
    )
  }
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {register && (
        <Link
          href={register.href}
          className={`${base} bg-primary text-primary-foreground hover:bg-primary-hover`}
        >
          {register.label}
        </Link>
      )}
      {signIn && (
        <Link
          href={signIn.href}
          className={`${base} border border-primary bg-surface text-primary hover:bg-primary-soft`}
        >
          {signIn.label}
        </Link>
      )}
    </div>
  )
}
