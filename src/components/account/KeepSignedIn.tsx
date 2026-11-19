'use client'

import { useEffect } from 'react'

import { keepResidentSignedIn } from '@/actions/account'

/** Renews an active resident's session in the background (the server does it at most daily). */
export function KeepSignedIn() {
  useEffect(() => {
    void keepResidentSignedIn()
  }, [])
  return null
}
