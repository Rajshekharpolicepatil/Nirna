import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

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
      { source: '/reporter', destination: '/admin/reporter', permanent: false },
      { source: '/reporter/dashboard', destination: '/admin/reporter', permanent: false },
      { source: '/reporter/news/create', destination: '/admin/collections/news/create', permanent: false },
      { source: '/reporter/news/:id(\\d+)/edit', destination: '/admin/collections/news/:id', permanent: false },
    ]
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
