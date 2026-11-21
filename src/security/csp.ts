/**
 * Phase 1 (K15): Content Security Policy, sent as REPORT-ONLY. Browsers check every script, style,
 * image, map tile and connection against this list and report anything outside it in the console —
 * but block nothing. Once a period of normal use shows no reports, it can be switched to the
 * enforcing `Content-Security-Policy` header (a separate, approved change).
 *
 * Every outside source the site uses today:
 * - Vercel Blob: photos (`*.public.blob.vercel-storage.com`) and direct uploads from the admin
 *   (`vercel.com/api/blob`, `*.blob.vercel-storage.com`);
 * - the map: OpenFreeMap style, tiles, fonts and icons (`tiles.openfreemap.org`) and the
 *   OpenStreetMap fallback tiles — or whatever NEXT_PUBLIC_MAP_STYLE_URL / NEXT_PUBLIC_MAP_TILE_URL
 *   point to. MapLibre draws in a web worker started from a `blob:` address.
 * Fonts are served by this site (next/font). There is no analytics or other third-party script.
 *
 * Scripts and styles still allow 'unsafe-inline': Next.js and the Payload admin use inline ones, and
 * removing that needs per-request nonces — a later step.
 */
const BLOB_PHOTOS = 'https://*.public.blob.vercel-storage.com'
const BLOB_UPLOADS = ['https://vercel.com', 'https://*.blob.vercel-storage.com']
const OPENFREEMAP = 'https://tiles.openfreemap.org'
const OSM_TILES = 'https://tile.openstreetmap.org'

/** The origin of a map URL from the environment ({s} sub-domains become a wildcard). */
export function originOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url.replace(/\{s\}/g, 'subdomain-wildcard').replace(/\{[^}]*\}/g, '0'))
    if (parsed.protocol !== 'https:') return null
    return `https://${parsed.host.replace('subdomain-wildcard', '*')}`
  } catch {
    return null
  }
}

export function contentSecurityPolicy(env: Record<string, string | undefined> = process.env): string {
  const dev = env.NODE_ENV !== 'production'
  const preview = env.VERCEL_ENV === 'preview'
  const mapStyle = originOf(env.NEXT_PUBLIC_MAP_STYLE_URL) ?? OPENFREEMAP
  const mapTiles = originOf(env.NEXT_PUBLIC_MAP_TILE_URL) ?? OSM_TILES
  const unique = (list: (string | false | null | undefined)[]) => [...new Set(list.filter(Boolean))].join(' ')

  const directives: Record<string, string> = {
    'default-src': "'self'",
    // 'unsafe-eval' only for the development server (React's dev tools); the Vercel toolbar only on previews.
    'script-src': unique(["'self'", "'unsafe-inline'", dev && "'unsafe-eval'", preview && 'https://vercel.live']),
    'style-src': "'self' 'unsafe-inline'",
    'img-src': unique(["'self'", 'data:', 'blob:', BLOB_PHOTOS, mapStyle, OPENFREEMAP, mapTiles, preview && 'https://vercel.live', preview && 'https://vercel.com']),
    'font-src': unique(["'self'", 'data:', preview && 'https://vercel.live']),
    'connect-src': unique(["'self'", BLOB_PHOTOS, ...BLOB_UPLOADS, mapStyle, OPENFREEMAP, mapTiles, dev && 'ws:', preview && 'https://vercel.live', preview && 'wss://ws-us3.pusher.com']),
    'media-src': unique(["'self'", BLOB_PHOTOS]),
    'worker-src': "'self' blob:",
    'frame-src': unique(["'self'", preview && 'https://vercel.live']),
    'frame-ancestors': "'self'",
    'object-src': "'none'",
    'base-uri': "'self'",
    'form-action': "'self'",
    'manifest-src': "'self'",
  }
  return Object.entries(directives)
    .map(([name, value]) => `${name} ${value}`)
    .join('; ')
}

export const CSP_HEADER = 'Content-Security-Policy-Report-Only'
