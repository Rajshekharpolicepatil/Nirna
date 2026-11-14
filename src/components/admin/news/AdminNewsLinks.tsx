'use client'

import Link from 'next/link'
import { useAuth } from '@payloadcms/ui'

/** Admin menu: News Management and Reporters (Super Admin) / My dashboard (reporters). */
export function AdminNewsLinks() {
  const { user } = useAuth<{ role?: string; accountStatus?: string }>()
  if (user?.accountStatus !== 'active') return null
  if (user.role === 'super-admin') {
    return (
      <>
        <Link className="nav__link nrd-navlink" href="/admin/news">
          News Management
        </Link>
        <Link className="nav__link nrd-navlink" href="/admin/reporters">
          Reporters
        </Link>
      </>
    )
  }
  if (user.role === 'reporter') {
    return (
      <Link className="nav__link nrd-navlink" href="/admin/reporter">
        My dashboard
      </Link>
    )
  }
  return null
}
