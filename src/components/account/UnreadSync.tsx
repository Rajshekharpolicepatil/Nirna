'use client'

import { useEffect } from 'react'

import { setResidentUnread } from '@/components/layout/residentStatus'

/** Keeps the header's unread count in step with the account page (e.g. after "Mark as read"). */
export function UnreadSync({ count }: { count: number }) {
  useEffect(() => {
    setResidentUnread(count)
  }, [count])
  return null
}
