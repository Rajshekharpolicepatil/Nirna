'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { getPayload, type TypedUser } from 'payload'

import { requestChanges, type ReviewResult, submitForReview } from '@/lib/content/review'

/**
 * Admin buttons "Submit for review" and "Request changes" (User Management spec §4). Who is asking
 * comes from the session cookie on the server; the rules are in lib/content/review.ts.
 */
async function whoIsAsking() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user: user && user.collection === 'users' ? (user as TypedUser) : null }
}

const refreshed = (result: ReviewResult) => {
  if (result.ok) revalidatePath('/admin', 'layout')
  return result
}

export async function submitForReviewAction(collection: string, id: number): Promise<ReviewResult> {
  const { payload, user } = await whoIsAsking()
  return refreshed(await submitForReview(payload, user, collection, id))
}

export async function requestChangesAction(collection: string, id: number, note: string): Promise<ReviewResult> {
  const { payload, user } = await whoIsAsking()
  return refreshed(await requestChanges(payload, user, collection, id, note))
}
