/**
 * Shared option lists for the News system (News, News Sources, Sync Logs, Audit Log) and the
 * public pages. Keep values stable: they are stored in the database.
 */

export const newsCategories = [
  { label: 'Village News', value: 'village' },
  { label: 'Education', value: 'education' },
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Village Development', value: 'development' },
  { label: 'Government Announcements', value: 'government' },
  { label: 'Culture and Festivals', value: 'culture' },
  { label: 'Sports', value: 'sports' },
  // December 2026: a villager's award or achievement; also listed on "Our Achievers".
  { label: 'Achievement', value: 'achievement' },
  { label: 'Other', value: 'other' },
] as const

/** Achievement details (category "Achievement"). Keep values stable: stored in the database. */
export const achievementFields = [
  { label: 'Education', value: 'education' },
  { label: 'Sports', value: 'sports' },
  { label: 'Agriculture', value: 'agriculture' },
  { label: 'Arts and Culture', value: 'arts' },
  { label: 'Government job', value: 'government-job' },
  { label: 'Defence and Police', value: 'defence' },
  { label: 'Social service', value: 'social-service' },
  { label: 'Other', value: 'other' },
] as const

export const achievementLevels = [
  { label: 'Village', value: 'village' },
  { label: 'Taluk', value: 'taluk' },
  { label: 'District', value: 'district' },
  { label: 'State', value: 'state' },
  { label: 'National', value: 'national' },
  { label: 'International', value: 'international' },
] as const

/** Ordered from most to least local; public routes /news/<value>. */
export const newsLocations = [
  { label: 'Nirna', value: 'nirna' },
  { label: 'Bidar', value: 'bidar' },
  { label: 'Karnataka', value: 'karnataka' },
  { label: 'India', value: 'india' },
] as const
export type NewsLocation = (typeof newsLocations)[number]['value']

/**
 * Only `published` is public. `deleted` is a soft delete (kept for history, restorable by the
 * Super Admin); `pending-review` holds external items the automatic rules were unsure about.
 */
export const newsStatuses = [
  { label: 'Draft', value: 'draft' },
  { label: 'Published', value: 'published' },
  { label: 'Unpublished', value: 'unpublished' },
  { label: 'Pending review', value: 'pending-review' },
  { label: 'Deleted', value: 'deleted' },
  { label: 'Archived', value: 'archived' },
] as const
export type NewsStatus = (typeof newsStatuses)[number]['value']

/** How the article entered the system. */
export const newsOrigins = [
  { label: 'NIRNA reporter', value: 'reporter' },
  { label: 'Super Admin', value: 'admin' },
  { label: 'External news API', value: 'external_api' },
  { label: 'Official RSS feed', value: 'official_rss' },
] as const
export type NewsOrigin = (typeof newsOrigins)[number]['value']
export const EXTERNAL_ORIGINS: readonly NewsOrigin[] = ['external_api', 'official_rss']

export const newsSourceTypes = [
  { label: 'Original NIRNA reporter', value: 'nirna-reporter' },
  { label: 'Official announcement', value: 'official-announcement' },
  { label: 'External news source', value: 'external-news' },
  { label: 'Government RSS feed', value: 'government-rss' },
] as const

/**
 * What the source's terms allow us to show. External items are never shown in full unless the
 * source explicitly permits it; images only when `allowImages` is set on the source.
 */
export const contentPermissions = [
  { label: 'Unknown — keep for review', value: 'unknown' },
  { label: 'Headline and link only', value: 'headline-link' },
  { label: 'Headline, short summary and link', value: 'summary' },
  { label: 'Full article (explicit permission)', value: 'full' },
  { label: 'Not permitted', value: 'not-permitted' },
] as const
export type ContentPermission = (typeof contentPermissions)[number]['value']

export const articleLanguages = [
  { label: 'Kannada', value: 'kn' },
  { label: 'English', value: 'en' },
  { label: 'Hindi', value: 'hi' },
  { label: 'Other', value: 'other' },
] as const
