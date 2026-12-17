import type { GlobalConfig } from 'payload'

import { group, sectionTabs, type Spec, textGlobalCommon } from './AccountTexts'

/**
 * Every word of the public announcement pages, the emergency banner and the homepage strip (Phase 3,
 * Stage 3.5), in Kannada and English, editable here. Its own global (about 97 texts fit in one).
 */
export const ANNOUNCEMENT_TEXT_GROUPS = {
  list: [
    ['heading', 'Announcements page: heading'],
    ['intro', 'Announcements page: introduction', { long: true }],
    ['liveHeading', 'Current announcements'],
    ['archiveHeading', 'Past announcements (history)'],
    ['noLive', 'No current announcements', { long: true }],
    ['noArchive', 'No past announcements', { long: true }],
    ['filterCategory', 'Filter: category'],
    ['filterAll', 'Filter: all'],
    ['showButton', 'Filter button'],
    ['pagesLabel', 'Pages (read aloud)'],
    ['previous', 'Previous page'],
    ['next', 'Next page'],
    ['pageOf', 'Page counter', { help: '{page}, {pages}' }],
  ],
  detail: [
    ['categoryLabel', 'Category'],
    ['publishedLabel', 'Published on'],
    ['expiresLabel', 'Valid until'],
    ['expiredNotice', 'This announcement has expired', { long: true }],
    ['backToList', 'Back to all announcements'],
  ],
  categories: [
    ['general', 'General'],
    ['water', 'Water supply'],
    ['electricity', 'Electricity'],
    ['road', 'Roads'],
    ['healthSafety', 'Health and safety'],
    ['emergency', 'Emergency alert'],
  ],
  banner: [
    ['emergencyLabel', 'Emergency banner: label'],
    ['issuedBySuperAdmin', 'Emergency banner: issued by the Super Admin'],
    ['issuedByStaff', 'Emergency banner: issued by Panchayat staff'],
    ['readMore', 'Emergency banner: read more'],
  ],
  home: [
    ['stripHeading', 'Homepage: announcements heading'],
    ['viewAll', 'Homepage: view all announcements'],
  ],
} as const satisfies Record<string, readonly Spec[]>

export const ANNOUNCEMENT_TEXT_GROUP_KEYS = Object.keys(ANNOUNCEMENT_TEXT_GROUPS) as (keyof typeof ANNOUNCEMENT_TEXT_GROUPS)[]

const LABELS: Record<keyof typeof ANNOUNCEMENT_TEXT_GROUPS, string> = {
  list: 'Announcements list page',
  detail: 'Announcement page',
  categories: 'Categories',
  banner: 'Emergency banner',
  home: 'Homepage strip',
}

export const AnnouncementTexts: GlobalConfig = {
  slug: 'announcement-texts',
  label: 'Announcement Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the public announcement pages, the emergency banner and the homepage strip.' },
  fields: sectionTabs(ANNOUNCEMENT_TEXT_GROUP_KEYS.map((key) => group(key, LABELS[key], [...ANNOUNCEMENT_TEXT_GROUPS[key]] as Spec[]))),
}
