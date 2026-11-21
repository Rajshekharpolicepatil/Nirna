import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import type { Field, TextFieldSingleValidation } from 'payload'

import { adminAccountsOnly, shownWhenVerified } from '@/access/fieldRead'

/**
 * Reusable field groups so every collection handles slugs, coordinates and
 * verification the same way.
 */

export const toSlug = (input: string): string =>
  input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * URL slug (one per document, not per language). Auto-filled from the English name/title
 * when left empty; must be lowercase Latin letters, digits and hyphens.
 */
export const slugField = (
  from: string,
  options: {
    /** Used when there is no English text to build the slug from (e.g. a Kannada-only article). */
    fallback?: () => string
  } = {},
): Field => ({
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: `Used in the page address. Leave empty to generate it from the English ${from}.`,
  },
  hooks: {
    beforeValidate: [
      ({ value, data, req }) => {
        if (typeof value === 'string' && value.trim()) return toSlug(value)
        // Only derive from English text: a Kannada title would produce an empty slug.
        const source = data?.[from]
        const english =
          typeof source === 'string' ? (req.locale === 'en' ? source : '') : source?.en
        const fromEnglish = english ? toSlug(english) : ''
        if (fromEnglish) return fromEnglish
        return value || options.fallback?.() || value
      },
    ],
  },
  validate: ((value) =>
    !value
      ? 'Enter a slug (or save the English version first so it can be generated).'
      : slugPattern.test(value)
        ? true
        : 'Use lowercase letters, numbers and hyphens only.') as TextFieldSingleValidation,
})

const latitude: Field = {
  name: 'latitude',
  type: 'number',
  min: -90,
  max: 90,
  admin: { width: '50%', step: 0.000001 },
}
const longitude: Field = {
  name: 'longitude',
  type: 'number',
  min: -180,
  max: 180,
  admin: { width: '50%', step: 0.000001 },
}

/**
 * Optional coordinates + verification flag. Unverified coordinates are never shown on the map
 * (requirements §5.6, §14). `requireVerifiedToPublish` makes verification mandatory for publishing.
 * `prefix` namespaces the field names (e.g. "mapCenter" → mapCenterLatitude, mapCenterVerified…);
 * without it the names are latitude / longitude / coordinatesVerified / coordinatesSource.
 */
export const coordinateFields = ({
  required = false,
  requireVerifiedToPublish = false,
  prefix,
}: { required?: boolean; requireVerifiedToPublish?: boolean; prefix?: string } = {}): Field => {
  const n = {
    lat: prefix ? `${prefix}Latitude` : 'latitude',
    lng: prefix ? `${prefix}Longitude` : 'longitude',
    verified: prefix ? `${prefix}Verified` : 'coordinatesVerified',
    source: prefix ? `${prefix}Source` : 'coordinatesSource',
  }
  return {
    type: 'collapsible',
    label: 'Location coordinates',
    admin: { initCollapsed: !required && !prefix },
    fields: [
      {
        type: 'row',
        fields: [
          // Phase 1 (K12): the public sees coordinates only once they are verified.
          { ...latitude, name: n.lat, required, access: { read: shownWhenVerified(n.verified) } },
          { ...longitude, name: n.lng, required, access: { read: shownWhenVerified(n.verified) } },
        ],
      },
      {
        name: n.verified,
        type: 'checkbox',
        defaultValue: false,
        label: 'Coordinates verified on the ground or from an official source',
        validate: (
          value: boolean | null | undefined,
          { data }: { data: Record<string, unknown> },
        ) => {
          const hasCoords = data?.[n.lat] != null && data?.[n.lng] != null
          if (value && !hasCoords) return 'Add latitude and longitude before marking them verified.'
          if (requireVerifiedToPublish && data?._status === 'published' && !value) {
            return 'Coordinates must be verified before this location can be published.'
          }
          return true
        },
      },
      {
        name: n.source,
        type: 'text',
        access: { read: adminAccountsOnly },
        admin: {
          description: 'How the coordinates were verified (e.g. "GPS on site, 2026-11-10").',
        },
      },
    ],
  }
}

/** Verification of the information itself (names, contacts, descriptions). */
export const verificationFields: Field = {
  type: 'collapsible',
  label: 'Verification',
  admin: { position: 'sidebar' },
  fields: [
    {
      name: 'verificationStatus',
      type: 'select',
      required: true,
      defaultValue: 'unverified',
      options: [
        { label: 'Unverified', value: 'unverified' },
        { label: 'Verified by NIRNA administrator', value: 'verified' },
      ],
    },
    {
      name: 'source',
      type: 'textarea',
      access: { read: adminAccountsOnly },
      admin: { description: 'Where this information came from (person, document, website).' },
    },
  ],
}

const URL_OR_PATH = 'Use a full URL (https://…) or a path starting with /'

const isUrlOrPath: TextFieldSingleValidation = (value) => {
  if (!value || value.startsWith('/')) return true
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol) ? true : URL_OR_PATH
  } catch {
    return URL_OR_PATH
  }
}

/** Where the plugin's checklist and Google preview read the SEO values (our group is `seo`). */
const SEO_PATHS = { titlePath: 'seo.title', descriptionPath: 'seo.description', imagePath: 'seo.image' }

/** Hard limits that existing content already respects; while typing, the plugin shows Google's ideal range. */
const atMost =
  (max: number, what: string) =>
  (value: unknown): true | string =>
    typeof value !== 'string' || value.length <= max ? true : `Keep the ${what} to ${max} characters or fewer.`

/** The plugin's image field (with its "Auto-generate"), as one picture for both languages. */
const shareImageField = MetaImageField({
  hasGenerateFn: true,
  relationTo: 'media',
  overrides: { label: 'Share image (WhatsApp, Facebook)', localized: false },
})
// The plugin's default note mentions a 12 MB limit; uploads here are capped at 10 MB.
if (shareImageField.admin) {
  shareImageField.admin.description = 'Empty: the first photo is used. Best under 500 KB (uploads up to 10 MB).'
}

/**
 * Per-language SEO (requirements §7.3, §16) with the official Payload SEO plugin's fields
 * (`@payloadcms/plugin-seo`): a checklist, Google's ideal lengths while typing, "Auto-generate"
 * buttons (`src/seo/generate.ts`, registered in payload.config) and a preview of the Google result.
 * Every field is optional: empty ones fall back on the website to the document's own title,
 * summary and photo (`src/seo/documents.ts`).
 *
 * The plugin's fields are placed here directly ("direct use of fields" in the plugin docs) under
 * the existing name `seo` — not the plugin's default `meta` — so the saved SEO text and the database
 * stay exactly as they were. The share image is one picture for both languages.
 */
export const seoFields: Field = {
  name: 'seo',
  type: 'group',
  label: 'SEO',
  admin: {
    description:
      'How this page appears in Google and when its link is shared on WhatsApp or Facebook. Empty fields use the page’s own title, summary and first photo — or press “Auto-generate” to fill a field from them, then adjust it.',
  },
  fields: [
    OverviewField(SEO_PATHS),
    { ...MetaTitleField({ hasGenerateFn: true }), label: 'Title in Google', validate: atMost(70, 'title') },
    {
      ...MetaDescriptionField({ hasGenerateFn: true }),
      label: 'Description in Google',
      validate: atMost(170, 'description'),
    },
    shareImageField,
    PreviewField({ hasGenerateFn: true, titlePath: SEO_PATHS.titlePath, descriptionPath: SEO_PATHS.descriptionPath }),
    {
      name: 'noindex',
      type: 'checkbox',
      label: 'Hide from search engines',
      admin: { description: 'Also leaves the page out of the sitemap.' },
    },
    {
      name: 'canonicalUrl',
      type: 'text',
      label: 'Canonical URL',
      validate: isUrlOrPath,
      admin: {
        description:
          'Rarely needed: only when this content is a copy of another page. Leave empty to use this page’s own address.',
      },
    },
  ],
}

/** Positive whole number. */
export const wholeNumber = (value: number | null | undefined): true | string =>
  value == null || (Number.isInteger(value) && value >= 0)
    ? true
    : 'Enter a whole number (0 or more).'

/**
 * Adds "this address is reserved" to a slug field's own validation — for addresses a section of
 * the site already uses (e.g. /places/temples, /news/bidar).
 */
export const reservedSlug = (field: Field, reserved: readonly string[]): Field => {
  if (field.type !== 'text') return field
  const base = field.validate as TextFieldSingleValidation | undefined
  const validate: TextFieldSingleValidation = (value, args) =>
    typeof value === 'string' && reserved.includes(value)
      ? `"${value}" is used by a section of the website. Please choose another address (e.g. "${value}-news").`
      : base
        ? base(value, args)
        : true
  return { ...field, validate } as Field
}
