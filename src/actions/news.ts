'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

export type TrashResult = { ok: true } | { ok: false; message: string }

/**
 * Reporter dashboard → "Delete Article". Moves the article to the Trash (soft delete) AS the
 * signed-in user, with access control on: the server decides who is asking (session cookie),
 * and the News rules allow it only for that reporter's own articles. Nothing is permanently
 * deleted here.
 */
export async function moveArticleToTrash(id: number): Promise<TrashResult> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, message: 'Unknown article.' }
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return { ok: false, message: 'Please sign in again.' }
  try {
    await payload.update({
      collection: 'news',
      id,
      data: { deletedAt: new Date().toISOString() },
      overrideAccess: false,
      user,
    })
    revalidatePath('/admin', 'layout')
    return { ok: true }
  } catch {
    return { ok: false, message: 'This article could not be deleted. It may not be yours, or it was already deleted.' }
  }
}
