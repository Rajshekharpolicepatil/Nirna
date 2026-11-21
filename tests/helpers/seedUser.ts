import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

export const testUser = {
  email: 'dev@payloadcms.com',
  // Meets the password rule for every account (Phase 1, K2): 8+ characters, not common, no name/email.
  password: 'Coconut-grove-7731-Tq',
}

// Only Super Admins may open /admin, so the e2e admin user gets that role (local test DB only).
const testUserData = {
  ...testUser,
  name: 'E2E Test Admin',
  role: 'super-admin' as const,
  accountStatus: 'active' as const,
}

/**
 * Seeds a test user for e2e admin tests.
 */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  // Delete existing test user if any
  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })

  // Create fresh test user
  await payload.create({
    collection: 'users',
    data: testUserData,
  })
}

/**
 * Cleans up test user after tests
 */
export async function cleanupTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })
}
