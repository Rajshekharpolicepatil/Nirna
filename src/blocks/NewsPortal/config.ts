import type { Block, Field } from 'payload'

const text = (name: string, width = '50%', description?: string): Field => ({
  name,
  type: 'text',
  localized: true,
  admin: { width, ...(description && { description }) },
})
const row = (...fields: Field[]): Field => ({ type: 'row', fields })

/**
 * The public News portal (/news and /news/<location>): search, location and category filters,
 * featured news, latest news and announcements — all from the ONE News collection (reporter
 * and external articles alike, only published ones). Also holds the article page's labels.
 */
export const NewsPortalBlock: Block = {
  slug: 'newsPortal',
  interfaceName: 'NewsPortalBlock',
  labels: { singular: 'News portal', plural: 'News portals' },
  fields: [
    {
      type: 'collapsible',
      label: 'Search and filters',
      fields: [
        row(text('searchLabel'), text('searchPlaceholder')),
        row(
          text('searchButton', '33%'),
          text('clearLabel', '33%'),
          text('resultsFor', '34%', 'e.g. "Results for"'),
        ),
        row(
          text('allLocationsLabel', '20%'),
          text('nirnaLabel', '20%'),
          text('bidarLabel', '20%'),
          text('karnatakaLabel', '20%'),
          text('indiaLabel', '20%'),
        ),
        row(
          text('allCategoriesLabel', '25%'),
          text('villageLabel', '25%'),
          text('educationLabel', '25%'),
          text('healthcareLabel', '25%'),
        ),
        row(
          text('developmentLabel', '25%'),
          text('governmentLabel', '25%'),
          text('cultureLabel', '25%'),
          text('sportsLabel', '25%'),
        ),
        row(text('otherLabel', '25%'), text('achievementLabel', '25%')),
        {
          // December 2026: everything is village news now, so the area filters are off by default.
          name: 'showLocationFilters',
          label: 'Show the area filters (Nirna / Bidar / Karnataka / India)',
          type: 'checkbox',
          defaultValue: false,
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Sections',
      fields: [
        row(text('featuredHeading'), text('latestHeading')),
        row(text('announcementsHeading'), text('announcementsEmptyText')),
        row(text('emptyText', '50%', 'Shown while there is no news.'), text('noResultsText')),
        row(
          text(
            'otherLanguageText',
            '50%',
            'Shown with the empty message when news exists only in the other language, e.g. "News is available in English:".',
          ),
          text(
            'otherLanguageLink',
            '50%',
            'Link to the other language\'s news, e.g. "Read news in English".',
          ),
        ),
        row(
          text('readMoreLabel', '33%'),
          text('nirnaBadge', '33%', 'e.g. "NIRNA Reporter"'),
          text('externalBadge', '34%', 'e.g. "External source"'),
        ),
        row(
          text('previousLabel', '33%'),
          text('nextLabel', '33%'),
          text('pageLabel', '34%', 'e.g. "Page {page} of {total}"'),
        ),
        {
          name: 'pageSize',
          type: 'number',
          defaultValue: 9,
          min: 3,
          max: 30,
          admin: { width: '33%' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Article page labels',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'article',
          type: 'group',
          label: false,
          fields: [
            row(
              text('byLabel', '25%', 'e.g. "By"'),
              text('publishedLabel', '25%'),
              text('updatedLabel', '25%'),
              text('imageCreditLabel', '25%', 'e.g. "Photo:"'),
            ),
            row(
              text('sourceLabel', '33%', 'e.g. "Source"'),
              text('readOriginalLabel', '33%', 'e.g. "Read the full article"'),
              text('originalPublishedLabel', '34%'),
            ),
            {
              name: 'externalNote',
              type: 'textarea',
              localized: true,
              admin: { description: 'Shown on external articles. {source} = publisher name.' },
            },
            row(
              text('shareLabel', '25%'),
              text('copyLinkLabel', '25%'),
              text('copiedLabel', '25%'),
              text('whatsappLabel', '25%'),
            ),
            // Tap a poster / main picture (Village Updates and Events): full screen, zoom, download.
            row(
              text(
                'viewPictureLabel',
                '33%',
                'Read aloud for the poster button, e.g. "View full size"',
              ),
              text('downloadLabel', '33%', 'e.g. "Download poster"'),
              text('closeLabel', '34%', 'e.g. "Close"'),
            ),
            row(text('relatedHeading'), text('backLabel')),
            row(
              text('unavailableTitle'),
              text('readInOtherLabel', '50%', 'e.g. "Read it in Kannada"'),
            ),
            {
              name: 'unavailableText',
              type: 'textarea',
              localized: true,
              admin: { description: 'Shown when an article has no text in this language.' },
            },
          ],
        },
      ],
    },
  ],
}
