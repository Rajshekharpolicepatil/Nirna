import type { Locale } from '@/i18n/config'
import { getPageBySlug, getSiteSettings } from '@/utilities/queries'

import type { ShareLabels } from './ShareBar'

/**
 * The share bar's words and the site name, for every page that shows the bar. The words are the
 * ones staff already edit in the CMS: Pages › Village Updates › Village Updates box › Article
 * labels (Share / Copy link / Link copied / WhatsApp). No new fields, no database change.
 */
export async function shareTexts(
  locale: Locale,
): Promise<{ labels: ShareLabels; siteName: string }> {
  const [page, settings] = await Promise.all([
    getPageBySlug('news', locale),
    getSiteSettings(locale),
  ])
  const portal = page?.layout?.find((b) => b.blockType === 'newsPortal')
  const a = (portal && 'article' in portal ? portal.article : null) ?? {}
  return {
    labels: {
      share: a.shareLabel ?? '',
      copy: a.copyLinkLabel ?? '',
      copied: a.copiedLabel ?? '',
      whatsapp: a.whatsappLabel ?? '',
    },
    siteName: settings.siteName ?? '',
  }
}
