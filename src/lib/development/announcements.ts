import type { NotificationCategory } from '@/collections/notificationCategories'
import { type Locale, localeTags } from '@/i18n/config'

/**
 * Announcements and emergency alerts (Phase 3, Stage 3.5): categories, when an announcement is
 * visible and live, and which residents' topic a notice uses. Labels here are only for the admin's
 * select fields; the website's wording comes from the CMS (Announcement Texts).
 *
 * Decisions: visible from "publish from" (checked when read, no background job — D12); notices to
 * residents once, when it first goes live (D11); emergency alerts always delivered and shown as a
 * site-wide banner while live.
 */
export const ANNOUNCEMENT_CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'water', label: 'Water supply' },
  { value: 'electricity', label: 'Electricity' },
  { value: 'road', label: 'Roads' },
  { value: 'health_safety', label: 'Health and safety' },
  { value: 'emergency', label: 'Emergency alert' },
] as const
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number]['value']

/** Emergency alerts may stay live for at most this long (the banner must not linger). */
export const EMERGENCY_MAX_DAYS = 7

type Timing = { publishFrom?: string | null; expiresAt?: string | null }

/** Started: no "publish from", or that moment has passed. */
export const hasStarted = (a: Timing, now = new Date()) => !a.publishFrom || new Date(a.publishFrom) <= now
/** Expired: an expiry that has passed. Expired announcements stay in the history. */
export const hasExpired = (a: Timing, now = new Date()) => Boolean(a.expiresAt) && new Date(a.expiresAt!) <= now
/** Live = started and not expired (for live lists, the banner and notices). */
export const isLive = (a: Timing, now = new Date()) => hasStarted(a, now) && !hasExpired(a, now)

/** Residents' topic for the notice: emergency alerts are always delivered; the rest are "Announcement". */
export const topicFor = (category: string): NotificationCategory => (category === 'emergency' ? 'emergency' : 'announcement')

/** Public addresses (decision D15). */
export const announcementsPath = (locale: Locale) => `/${locale}/announcements`
export const announcementPath = (locale: Locale, slug: string) => `/${locale}/announcements/${slug}`

/** Date and time, in India time ("15 Dec 2026, 10:30 am"). */
export const formatAnnouncementTime = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(localeTags[locale], { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
