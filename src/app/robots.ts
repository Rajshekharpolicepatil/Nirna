import type { MetadataRoute } from 'next'

import { defaultLocale } from '@/i18n/config'
import { isHiddenFromSearch } from '@/seo/metadata'
import { getSiteSettings } from '@/utilities/queries'
import { getSiteUrl } from '@/utilities/siteUrl'

// Read on every request so Site Settings › "Hide the whole site" applies without a deploy.
export const dynamic = 'force-dynamic'

/** AI search and assistant crawlers, allowed so the village can be cited in AI answers. */
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
]

const DISALLOW = ['/admin', '/api/', '/next/']

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (isHiddenFromSearch(await getSiteSettings(defaultLocale))) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }

  return {
    // A crawler with its own group ignores `*`, so each group repeats the private paths.
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      { userAgent: AI_CRAWLERS, allow: '/', disallow: DISALLOW },
    ],
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  }
}
