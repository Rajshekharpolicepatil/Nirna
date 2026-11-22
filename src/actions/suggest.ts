'use server'

import { createHash } from 'node:crypto'

import config from '@payload-config'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { getSignedInResident } from '@/auth/residentSession'
import { notifyOffice, suggestionNotice } from '@/email/officeNotices'
import { parseSuggestion, type SuggestState } from '@/utilities/suggestion'

/**
 * Per rolling hour. The per-sender limit is the real protection; the site-wide one is only a
 * storage safety ceiling, set far above normal village traffic so one sender can't easily use it
 * up for everyone (for stronger bot protection see Vercel BotID / Firewall).
 */
const PER_SENDER_PER_HOUR = 3
const SITE_WIDE_PER_HOUR = 500

/**
 * Saves a visitor's suggestion as a PRIVATE "Suggestions" entry for the Super Admin to review.
 * Nothing is published. Guards: honeypot + timing (bots), field validation, and rate limits
 * counted in the database (works across serverless instances). The visitor's network address is
 * only kept as a salted one-way hash.
 */
export async function submitSuggestion(
  _previous: SuggestState,
  form: FormData,
): Promise<SuggestState> {
  const parsed = parseSuggestion(form, Date.now())
  // Bots get the same "thank you" so they learn nothing; nothing is stored.
  if (!parsed.ok) return { status: parsed.reason === 'bot' ? 'ok' : 'invalid' }

  try {
    const h = await headers()
    // `x-real-ip` is set by the hosting platform (Vercel) to the visitor's address and cannot be
    // supplied by the visitor; `x-forwarded-for` is only a fallback for other hosts.
    const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    const senderHash = createHash('sha256')
      .update(`${ip}|${process.env.PAYLOAD_SECRET ?? ''}`)
      .digest('hex')
      .slice(0, 32)

    const payload = await getPayload({ config })
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const [mine, all] = await Promise.all([
      payload.count({
        collection: 'content-submissions',
        where: { and: [{ senderHash: { equals: senderHash } }, { createdAt: { greater_than: since } }] },
      }),
      payload.count({
        collection: 'content-submissions',
        where: { createdAt: { greater_than: since } },
      }),
    ])
    if (mine.totalDocs >= PER_SENDER_PER_HOUR || all.totalDocs >= SITE_WIDE_PER_HOUR) {
      return { status: 'rate' }
    }

    // Phase 2: a signed-in (active) resident's suggestion is linked to their account — from the
    // sign-in cookie only, never from the form — so it shows in their My Submissions. Visitors who
    // are not signed in send it exactly as before.
    const resident = await getSignedInResident().catch(() => null)
    const owner = resident?.accountStatus === 'active' ? resident.id : undefined

    // Local API: trusted server code after the checks above (the public API cannot create these).
    const created = await payload.create({
      collection: 'content-submissions',
      data: { ...parsed.data, status: 'new', senderHash, ...(owner && { resident: owner }) },
    })
    // Parallel sends can all pass the count above; re-check and undo any over the limit.
    const recount = await payload.count({
      collection: 'content-submissions',
      where: { and: [{ senderHash: { equals: senderHash } }, { createdAt: { greater_than: since } }] },
    })
    if (recount.totalDocs > PER_SENDER_PER_HOUR) {
      await payload.delete({ collection: 'content-submissions', id: created.id })
      return { status: 'rate' }
    }
    // The office hears about it by email (after the answer is sent).
    after(() =>
      notifyOffice(payload, suggestionNotice({ id: created.id, placeName: parsed.data.placeName, location: parsed.data.location })),
    )
    return { status: 'ok' }
  } catch (error) {
    console.error('Suggestion could not be saved', error)
    return { status: 'error' }
  }
}
