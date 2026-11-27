import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

import { contentSecurityPolicy, CSP_HEADER } from './src/security/csp'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // E2E tests run their own dev server next to yours; Next 16 needs a separate build dir for that.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    // Photos stored in Vercel Blob (public store) are served from this domain.
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  // The reporter screens live inside the admin panel (Payload's editor, media upload and both
  // languages); these short addresses forward there. Runs before the language proxy.
  async redirects() {
    return [
      // Reporters work in Payload's own admin: the dashboard ("My articles") and the News list.
      { source: '/reporter', destination: '/admin', permanent: false },
      { source: '/reporter/dashboard', destination: '/admin', permanent: false },
      { source: '/reporter/news/create', destination: '/admin/collections/news/create', permanent: false },
      { source: '/reporter/news/:id(\\d+)/edit', destination: '/admin/collections/news/:id', permanent: false },
      // Old addresses of the former custom admin screens → Payload's own screens.
      { source: '/admin/reporter', destination: '/admin', permanent: false },
      { source: '/admin/news', destination: '/admin/collections/news', permanent: false },
      { source: '/admin/reporters', destination: '/admin/collections/users?where%5Brole%5D%5Bequals%5D=reporter', permanent: false },
      // Stage 3.0 (bug B4): menu addresses with no page of their own. Temporary (not permanent),
      // so a real page can take the address later without browsers remembering the redirect.
      // "Services" in the menu means the Places & Services directory.
      { source: '/:locale(kn|en)/services', destination: '/:locale/places', permanent: false },
      { source: '/:locale(kn|en)/complaints', destination: '/:locale/resident/complaints', permanent: false },
    ]
  },
  // Basic security headers on every response. (HTTPS-only is enforced by Vercel; the admin and
  // live preview are same-site, so framing stays allowed for this site only.)
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // The map's "near me" uses location on this site only; nothing else is allowed.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), geolocation=(self)' },
          // Phase 1 (K15): report-only for now — reports problems in the browser, blocks nothing.
          { key: CSP_HEADER, value: contentSecurityPolicy() },
        ],
      },
    ]
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
