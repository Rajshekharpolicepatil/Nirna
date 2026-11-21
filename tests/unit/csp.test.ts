import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy, originOf } from '@/security/csp'

/** Phase 1, K15: the report-only Content Security Policy lists every source the site uses. */
const directive = (policy: string, name: string) =>
  policy
    .split('; ')
    .find((d) => d.startsWith(`${name} `))
    ?.slice(name.length + 1)
    .split(' ') ?? []

describe('contentSecurityPolicy', () => {
  it('production: own site, Blob photos and uploads, the default map; no eval, no plugins, no framing by others', () => {
    const policy = contentSecurityPolicy({ NODE_ENV: 'production' })
    expect(directive(policy, 'default-src')).toEqual(["'self'"])
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-eval'")
    expect(directive(policy, 'img-src')).toEqual(expect.arrayContaining(['https://*.public.blob.vercel-storage.com', 'https://tiles.openfreemap.org', 'https://tile.openstreetmap.org']))
    expect(directive(policy, 'connect-src')).toEqual(expect.arrayContaining(['https://vercel.com', 'https://*.blob.vercel-storage.com', 'https://tiles.openfreemap.org']))
    expect(directive(policy, 'worker-src')).toContain('blob:')
    expect(directive(policy, 'object-src')).toEqual(["'none'"])
    expect(directive(policy, 'frame-ancestors')).toEqual(["'self'"])
    expect(policy).not.toContain('vercel.live')
  })

  it('the development server may eval and use its reload socket; previews allow the Vercel toolbar', () => {
    expect(directive(contentSecurityPolicy({ NODE_ENV: 'development' }), 'script-src')).toContain("'unsafe-eval'")
    expect(directive(contentSecurityPolicy({ NODE_ENV: 'development' }), 'connect-src')).toContain('ws:')
    expect(directive(contentSecurityPolicy({ NODE_ENV: 'production', VERCEL_ENV: 'preview' }), 'script-src')).toContain('https://vercel.live')
  })

  it('follows the map addresses set in the environment', () => {
    const policy = contentSecurityPolicy({
      NODE_ENV: 'production',
      NEXT_PUBLIC_MAP_STYLE_URL: 'https://maps.example.org/styles/bright.json',
      NEXT_PUBLIC_MAP_TILE_URL: 'https://{s}.tiles.example.net/{z}/{x}/{y}.png',
    })
    expect(directive(policy, 'connect-src')).toEqual(expect.arrayContaining(['https://maps.example.org', 'https://*.tiles.example.net']))
    expect(directive(policy, 'img-src')).toContain('https://*.tiles.example.net')
    expect(originOf('http://insecure.example')).toBeNull()
    expect(originOf('not a url')).toBeNull()
  })
})
