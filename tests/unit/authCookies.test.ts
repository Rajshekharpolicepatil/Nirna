// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

/** Cookie settings for both account types (admin `payload-token`, resident `nirna-resident-token`). */
describe('auth cookie settings', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('residents use their own cookie name, never the admin one', async () => {
    const { RESIDENT_COOKIE } = await import('@/auth/residentCookie')
    expect(RESIDENT_COOKIE).toBe('nirna-resident-token')
    expect(RESIDENT_COOKIE).not.toBe('payload-token')
  })

  it('cookies are Secure in production and SameSite=Lax', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { authCookieSettings } = await import('@/auth/residentCookie')
    expect(authCookieSettings).toEqual({ sameSite: 'Lax', secure: true })
  })

  it('are not Secure in local development (plain http://localhost)', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const { authCookieSettings } = await import('@/auth/residentCookie')
    expect(authCookieSettings.secure).toBe(false)
  })
})
