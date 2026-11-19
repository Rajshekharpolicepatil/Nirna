import 'server-only'

import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload, type Payload, type TypedUser } from 'payload'

import { isSuperAdmin } from '@/access/roles'

/**
 * For Server Actions behind admin buttons: who is asking, checked on the server from the session
 * cookie. Returns null unless it is an active Super Admin. Actions then run WITH access control
 * as that user, so a forged request from anyone else fails twice over.
 */
export async function asSuperAdmin(): Promise<{ payload: Payload; user: TypedUser } | null> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return user && isSuperAdmin(user) ? { payload, user } : null
}
