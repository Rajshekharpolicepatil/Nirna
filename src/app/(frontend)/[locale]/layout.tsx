import type { Metadata, Viewport } from 'next'
import { CorrectionsBox } from '@/components/corrections/CorrectionsBox'
import { CorrectionsPanel } from '@/components/corrections/CorrectionsPanel'
import { correctionsFrom } from '@/components/corrections/contact'
import { Inter, Noto_Sans_Kannada, Noto_Serif, Noto_Serif_Kannada } from 'next/font/google'
import { notFound } from 'next/navigation'

import { EmergencyBanner } from '@/components/announcements/LiveAnnouncements'
import { JsonLd } from '@/components/JsonLd'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { isLocale, locales, localeTags } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { InstallPrompt } from '@/pwa/InstallPrompt'
import { APP_THEME } from '@/pwa/manifest'
import { EARLY_CAPTURE_SCRIPT, promptSettingsFrom } from '@/pwa/rules'
import { ServiceWorker } from '@/pwa/ServiceWorker'
import { installTextsFrom } from '@/pwa/texts'
import { organizationLd, villageLd, websiteLd } from '@/seo/jsonLd'
import { generateSiteMeta } from '@/seo/metadata'
import { isPreview } from '@/utilities/preview'
import { getSiteSettings, getVillageProfile } from '@/utilities/queries'
import { getSiteChrome } from '@/utilities/siteChrome'

import '../globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const notoKannada = Noto_Sans_Kannada({
  subsets: ['kannada'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-kannada',
  display: 'swap',
})
// Serif headings (mockup: "About Nirna", "Explore Nirna"). Only the weights in use are loaded.
const notoSerif = Noto_Serif({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-noto-serif',
  display: 'swap',
})
const notoSerifKannada = Noto_Serif_Kannada({
  subsets: ['kannada'],
  weight: ['700'],
  variable: '--font-noto-serif-kannada',
  display: 'swap',
})

const fontVariables = [inter, notoKannada, notoSerif, notoSerifKannada]
  .map((f) => f.variable)
  .join(' ')

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }))
}

/**
 * Mobile viewport: `viewport-fit=cover` lets `env(safe-area-inset-*)` work on notched phones (the
 * app popup uses it); the theme colour tints the browser bar and the installed app's title bar.
 * Zoom stays allowed.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: APP_THEME,
}

/** Site-wide defaults from Site Settings; each page sets its own canonical, hreflang and image. */
export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  return generateSiteMeta(locale)
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()

  const t = getDictionary(locale)
  const [chrome, preview, settings, village] = await Promise.all([
    getSiteChrome(locale),
    isPreview(),
    getSiteSettings(locale),
    getVillageProfile(locale),
  ])

  // Installable app (src/pwa): off in preview, where editors look at drafts.
  const installTexts = installTextsFrom(settings)
  const promptSettings = promptSettingsFrom(
    settings.installApp,
    process.env.NEXT_PUBLIC_DISABLE_INSTALL_PROMPT === 'true',
  )
  const showInstall = promptSettings.enabled && !preview
  // "Help us keep the information correct" (Site Settings › Corrections notice).
  const corrections = correctionsFrom(settings)

  return (
    <html lang={localeTags[locale]} className={fontVariables}>
      <body className="min-h-screen bg-page font-sans text-ink antialiased">
        {/* Keeps Chrome's install offer if it arrives before the page is interactive. */}
        {showInstall && <script dangerouslySetInnerHTML={{ __html: EARLY_CAPTURE_SCRIPT }} />}
        <JsonLd
          nodes={[
            websiteLd(settings, locale),
            organizationLd(settings, locale),
            villageLd(village, locale),
          ]}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-foreground"
        >
          {t.skipToContent}
        </a>

        {process.env.NODE_ENV !== 'production' && (
          <p className="bg-warning-bg px-4 py-1 text-center text-sm text-warning-ink" role="note">
            {t.devNotice}
          </p>
        )}

        {preview && (
          <>
            {/* Admin-only: shows drafts and refreshes on each save in live preview. */}
            <LivePreviewListener />
            <p
              className="bg-primary px-4 py-1 text-center text-sm text-primary-foreground"
              role="note"
            >
              Preview: showing the latest draft.{' '}
              <a href={`/next/exit-preview?path=/${locale}`} className="underline">
                Exit preview
              </a>
            </p>
          </>
        )}

        <SiteHeader
          locale={locale}
          t={t}
          logo={chrome.logo}
          items={chrome.navItems}
          account={chrome.account}
        />
        {/* Stage 3.5: live emergency alerts on every page (asked for on each view; pages are cached). */}
        <EmergencyBanner locale={locale} />

        <main id="main">{children}</main>
        {corrections && <CorrectionsBox texts={corrections} />}

        <SiteFooter
          locale={locale}
          logo={chrome.logo}
          columns={chrome.footer.columns}
          disclaimer={chrome.footer.disclaimer}
          copyright={chrome.footer.copyright}
        />

        {!preview && (
          <ServiceWorker
            updateText={installTexts.updateText}
            updateButton={installTexts.updateButton}
            closeLabel={installTexts.closeLabel}
          />
        )}
        {corrections && !preview && <CorrectionsPanel texts={corrections} />}
        {showInstall && <InstallPrompt settings={promptSettings} texts={installTexts} />}
      </body>
    </html>
  )
}
