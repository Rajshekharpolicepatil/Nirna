import type { GlobalConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { anyone, superAdminOnly } from '@/access'
import { revalidateGlobalAfterChange } from '@/hooks/revalidateSite'

/** Site-wide identity: name, description (SEO default) and logo. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site Settings',
  admin: { group: 'Website', hidden: hiddenUnlessSuperAdmin },
  access: { read: anyone, update: superAdminOnly },
  hooks: { afterChange: [revalidateGlobalAfterChange] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'General',
          fields: [
            { name: 'siteName', type: 'text', required: true, localized: true },
            {
              name: 'siteDescription',
              type: 'textarea',
              localized: true,
              maxLength: 170,
              admin: {
                description: 'Default search-engine description for pages without their own.',
              },
            },
            {
              type: 'collapsible',
              label: 'Logo',
              fields: [
                {
                  name: 'logo',
                  type: 'upload',
                  relationTo: 'media',
                  admin: {
                    description:
                      'Official logo image. While empty, a temporary emblem is shown with the text below.',
                  },
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'logoTitle', type: 'text', admin: { width: '50%' } },
                    {
                      name: 'logoSubtitle',
                      type: 'text',
                      localized: true,
                      admin: { width: '50%' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Search engines and sharing',
          fields: [
            {
              name: 'ogImageDefault',
              type: 'upload',
              relationTo: 'media',
              label: 'Default share image',
              admin: {
                description:
                  'Shown when a page without its own photo is shared on WhatsApp or Facebook. Best at 1200×630.',
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'googleSiteVerification',
                  type: 'text',
                  admin: {
                    width: '50%',
                    description: 'Google Search Console: the content="…" value of the HTML tag.',
                  },
                },
                {
                  name: 'bingSiteVerification',
                  type: 'text',
                  admin: {
                    width: '50%',
                    description: 'Bing Webmaster Tools: the content="…" value of the HTML tag.',
                  },
                },
              ],
            },
            {
              name: 'hideFromSearchEngines',
              type: 'checkbox',
              label: 'Hide the whole site from search engines',
              admin: {
                description:
                  'For a site that isn’t ready yet: every page gets noindex, robots.txt blocks crawlers and the sitemap is empty.',
              },
            },
          ],
        },
        {
          // Installable app (PWA): the "Get the app" popup, update message and offline page. All
          // visible words are here, in both languages; see src/pwa/.
          name: 'installApp',
          label: 'Install as app',
          admin: {
            description:
              'Visitors can add the website to their phone’s home screen, where it opens like an app.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'enabled',
                  label: 'Show the “Get the app” popup',
                  type: 'checkbox',
                  defaultValue: true,
                  admin: { width: '33%' },
                },
                {
                  name: 'minPages',
                  label: 'Show from this page of a visit',
                  type: 'number',
                  required: true,
                  defaultValue: 2,
                  min: 1,
                  max: 20,
                  admin: { width: '33%' },
                },
                {
                  name: 'snoozeDays',
                  label: 'After “Not now”, hide for (days)',
                  type: 'number',
                  required: true,
                  defaultValue: 30,
                  min: 1,
                  max: 365,
                  admin: { width: '33%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'appName',
                  label: 'App name under the home-screen icon',
                  type: 'text',
                  localized: true,
                  maxLength: 12,
                  admin: { width: '50%', description: 'Short: about 12 letters at most.' },
                },
                {
                  name: 'heading',
                  label: 'Popup heading',
                  type: 'text',
                  localized: true,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'installText',
              label: 'Popup text (Android, computers)',
              type: 'text',
              localized: true,
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'iosText',
                  label: 'Popup text (iPhone, iPad)',
                  type: 'text',
                  localized: true,
                  admin: { width: '67%', description: '{share} is replaced by the Share icon.' },
                },
                {
                  name: 'shareLabel',
                  label: 'Share icon name for screen readers',
                  type: 'text',
                  localized: true,
                  admin: { width: '33%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'installButton',
                  label: 'Install button',
                  type: 'text',
                  localized: true,
                  admin: { width: '33%' },
                },
                {
                  name: 'laterButton',
                  label: '“Not now” button',
                  type: 'text',
                  localized: true,
                  admin: { width: '33%' },
                },
                {
                  name: 'closeLabel',
                  label: 'Close (×) label for screen readers',
                  type: 'text',
                  localized: true,
                  admin: { width: '33%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'updateText',
                  label: 'New-version message',
                  type: 'text',
                  localized: true,
                  admin: { width: '50%' },
                },
                {
                  name: 'updateButton',
                  label: 'Update button',
                  type: 'text',
                  localized: true,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'offlineHeading',
                  label: 'Offline page heading',
                  type: 'text',
                  localized: true,
                  admin: { width: '50%' },
                },
                {
                  name: 'offlineRetry',
                  label: 'Offline page “Try again” button',
                  type: 'text',
                  localized: true,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'offlineText',
              label: 'Offline page text',
              type: 'text',
              localized: true,
              admin: {
                description:
                  'Shown in the app when there is no internet. Visitors get a changed offline page after the next app update.',
              },
            },
          ],
        },
        {
          // "Help us keep the information correct": a first-visit panel and a "Spotted a mistake?"
          // box on every page (src/components/corrections). Hidden until a WhatsApp number or an
          // email is filled in.
          name: 'corrections',
          label: 'Corrections notice',
          admin: {
            description:
              'Asks visitors to tell you about mistakes. Shown once as a panel on a visitor’s first visit, and as a small box at the end of every page.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'enabled',
                  label: 'Show the corrections notice',
                  type: 'checkbox',
                  defaultValue: true,
                  admin: { width: '34%' },
                },
                {
                  name: 'whatsappNumber',
                  label: 'WhatsApp number',
                  type: 'text',
                  validate: (value: string | null | undefined) =>
                    !value || /^\+?[\d\s-]{10,18}$/.test(value.trim())
                      ? true
                      : 'Use the full number with country code, e.g. +91 98765 43210',
                  admin: {
                    width: '33%',
                    description: 'With country code, e.g. +91 98765 43210. Shown publicly.',
                  },
                },
                {
                  name: 'email',
                  label: 'Email',
                  type: 'email',
                  admin: { width: '33%', description: 'Shown publicly.' },
                },
              ],
            },
            {
              type: 'collapsible',
              label: 'First-visit panel',
              fields: [
                { name: 'heading', label: 'Heading', type: 'text', localized: true },
                { name: 'message', label: 'Message', type: 'textarea', localized: true },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'whatsappButton',
                      label: 'WhatsApp button',
                      type: 'text',
                      localized: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'emailButton',
                      label: 'Email button',
                      type: 'text',
                      localized: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'okButton',
                      label: '“OK, got it” button',
                      type: 'text',
                      localized: true,
                      admin: { width: '34%' },
                    },
                  ],
                },
              ],
            },
            {
              type: 'collapsible',
              label: 'Box at the end of every page',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'boxHeading',
                      label: 'Heading',
                      type: 'text',
                      localized: true,
                      admin: { width: '50%' },
                    },
                    {
                      name: 'boxText',
                      label: 'Text',
                      type: 'text',
                      localized: true,
                      admin: { width: '50%' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'messageTemplate',
              label: 'Ready-typed message',
              type: 'text',
              localized: true,
              admin: {
                description:
                  'Filled in when a visitor taps WhatsApp (and used as the email subject). {page} = the page’s name, {url} = its address.',
              },
            },
          ],
        },
        {
          // Phase 2 (D9): rules for residents reopening a resolved complaint. Panchayat policy, not law;
          // change them here at any time.
          name: 'residentServices',
          label: 'Resident Services',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'reopenWithinDays',
                  label: 'A resolved complaint can be reopened within (days)',
                  type: 'number',
                  required: true,
                  defaultValue: 30,
                  min: 1,
                  max: 365,
                  admin: { width: '50%' },
                },
                {
                  name: 'maxReopens',
                  label: 'Maximum times a complaint can be reopened',
                  type: 'number',
                  required: true,
                  defaultValue: 2,
                  min: 0,
                  max: 10,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              // Phase 2, Stage 2.7 (approved retention): finished submissions are anonymised, never deleted.
              name: 'keepFinishedYears',
              label: 'Anonymise closed, rejected or withdrawn submissions after (years)',
              type: 'number',
              required: true,
              defaultValue: 3,
              min: 1,
              max: 50,
              admin: {
                description:
                  'After this many years from closing, the resident’s name link and their own words are removed. The record itself (kind, category, status, dates, rating) stays for statistics.',
              },
            },
          ],
        },
      ],
    },
  ],
}
