import 'server-only'

import { getPayloadClient } from './residentSession'

/**
 * The link from the verification email: mark the address as verified (Payload clears the
 * single-use token) and activate the account. Returns false for an unknown or used link.
 */
export async function verifyResidentEmail(token: string): Promise<boolean> {
  if (!/^[a-f0-9]{20,128}$/i.test(token)) return false
  const payload = await getPayloadClient()
  const resident = await payload.db.findOne<{ id: number; accountStatus?: string }>({
    collection: 'residents',
    where: { _verificationToken: { equals: token } },
  })
  if (!resident) return false
  try {
    await payload.verifyEmail({ collection: 'residents', token })
  } catch {
    return false
  }
  if (resident.accountStatus === 'pending-verification') {
    await payload.update({
      collection: 'residents',
      id: resident.id,
      data: { accountStatus: 'active' },
      overrideAccess: true,
    })
  }
  return true
}
