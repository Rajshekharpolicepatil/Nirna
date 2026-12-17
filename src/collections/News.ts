import type { CollectionConfig } from 'payload'

import { APIError } from 'payload'

import {
  hiddenUnlessNews,
  newsCreate,
  newsDelete,
  newsPlacementField,
  newsRead,
  newsReadVersions,
  newsUpdate,
  superAdminNewsField,
} from '@/access/news'
import { assignedToField, can, changesContent, scopeWhere } from '@/access/permissions'
import { isStaff, isSuperAdmin } from '@/access/roles'
import { reservedSlug, seoFields, slugField } from '@/fields'
import { auditNewsChange, auditNewsDelete } from '@/hooks/auditNews'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { type Location, withinCoverage } from '@/lib/newsSync/rules'
import { previewAdmin } from '@/utilities/generatePreviewPath'
import { newsDrafts } from '@/lib/content/newsDrafts'
import { withContentWorkflow } from '@/lib/content/workflow'

import {
  achievementFields,
  achievementLevels,
  articleLanguages,
  contentPermissions,
  newsCategories,
  newsLocations,
  newsOrigins,
  newsSourceTypes,
  newsStatuses,
} from './news/options'
import { adminAccountsOnly } from '@/access/fieldRead'

/** Ownership, origin, publication date and import data: Super Admin / server only. */
const PROTECTED = { create: superAdminNewsField, update: superAdminNewsField }
/** Sync bookkeeping: as PROTECTED, and not in the public API either (Phase 1, K12). */
const INTERNAL = { ...PROTECTED, read: adminAccountsOnly }

/** Slug for an article without English text (e.g. Kannada only): news-20261114-k3f9. */
const fallbackSlug = () => {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  return `news-${day}-${Math.random().toString(36).slice(2, 6)}`
}

/**
 * The ONE News collection (requirements: News Management System). Holds both articles written
 * by NIRNA reporters / the Super Admin and items collected from approved external APIs and
 * official RSS feeds — told apart by `newsOrigin`, never by separate collections.
 *
 * Visibility is the `status` field: only `published` is public. Deleting uses Payload's Trash
 * (soft delete: `deletedAt` is set, the Super Admin can restore or delete permanently from the
 * Trash view); `status` is kept in step — trashing sets "deleted", restoring sets "unpublished"
 * so nothing goes live again without a deliberate publish. Revision history is kept with versions.
 *
 * Who may do what: access/news.ts (reporters, Panchayat Staff, public) and access/permissions.ts.
 */
export const News: CollectionConfig = withContentWorkflow({
  slug: 'news',
  // Shown as "Village Updates" since December 2026 (news written in the village).
  labels: { singular: 'Village update', plural: 'Village Updates' },
  admin: {
    ...previewAdmin('news'),
    group: 'Village Updates',
    useAsTitle: 'title',
    defaultColumns: [
      'title',
      'status',
      'newsOrigin',
      'coverageLocation',
      'category',
      'authorName',
      'publishedAt',
    ],
    listSearchableFields: ['title', 'slug', 'sourceName'],
    // Payload's list "Group by" (e.g. by Status or News Origin).
    groupBy: true,
    // Reporters see all News (read-only except their own); staff see what their switches allow.
    hidden: hiddenUnlessNews,
  },
  // Saved list views ("Pending review", "External news", …) — see queryPresets in payload.config.
  enableQueryPresets: true,
  // Payload drafts (Stage U3): a revision of a live article is saved as a draft version and the
  // live article (the main record, `status: published`) stays unchanged until it is published.
  versions: { drafts: true, maxPerDoc: 30 },
  trash: true,
  defaultSort: '-publishedAt',
  access: {
    read: newsRead,
    readVersions: newsReadVersions,
    create: newsCreate,
    update: newsUpdate,
    delete: newsDelete,
  },
  hooks: {
    afterChange: [...revalidateHooks.afterChange, auditNewsChange],
    afterDelete: [...revalidateHooks.afterDelete, auditNewsDelete],
    beforeOperation: [newsDrafts.beforeOperation],
    beforeChange: [
      newsDrafts.fromPublishButtons,
      async ({ data, originalDoc, req, operation }) => {
        const now = new Date().toISOString()
        const superAdmin = isSuperAdmin(req.user)

        if (isStaff(req.user)) {
          // Panchayat Staff: their News switches (access/news.ts decided they may write at all).
          const user = req.user!
          const trashingNow = Boolean(data.deletedAt) && !originalDoc?.deletedAt
          if (originalDoc?.deletedAt && data.deletedAt === null) {
            throw new APIError('Only the Super Admin can restore deleted articles.', 403, undefined, true)
          }
          if (trashingNow && !can(user, 'news', 'edit')) {
            // Delete lets you move an article to the Trash — not change it on the way.
            const { deletedAt: _d, deletedBy: _b, status: _s, ...rest } = data
            if (changesContent(rest, originalDoc)) {
              throw new APIError('You can delete this article, but not change it.', 403, undefined, true)
            }
          }
          if (!trashingNow) {
            // Anything that is or becomes public (publish, unpublish, changing the live article)
            // needs Publish. Without it, changes are saved as a draft REVISION (Stage U3): the live
            // article stays as it is until someone with Publish publishes the revision.
            const before = originalDoc?.status
            const after = data.status ?? before
            if (!req.context.savingDraft && (after === 'published' || before === 'published') && !can(user, 'news', 'publish')) {
              throw new APIError(
                'You can save drafts, but you do not have permission to publish or change published news.',
                403,
                undefined,
                true,
              )
            }
            if (after && !['draft', 'published', 'unpublished', 'pending-review', 'archived'].includes(after)) {
              throw new APIError('Use Delete to remove an article.', 403, undefined, true)
            }
            if (operation === 'update' && !can(user, 'news', 'edit') && changesContent(data, originalDoc)) {
              throw new APIError('You can publish this article, but you do not have permission to edit it.', 403, undefined, true)
            }
          }
          if (operation === 'create') {
            data.author = user.id
            data.createdBySource = 'admin'
            if (scopeWhere(user, 'news') !== true) data.assignedTo = [user.id]
          }
        } else if (req.user && !superAdmin) {
          // A reporter. The server decides ownership and origin; values sent by the browser are
          // ignored or refused.
          if (operation === 'create') {
            data.author = req.user.id
            data.newsOrigin = 'reporter'
            data.createdBySource = 'reporter-dashboard'
            data.sourceType = data.sourceType ?? 'nirna-reporter'
          }
          if (
            data.sourceType &&
            data.sourceType !== 'nirna-reporter' &&
            data.sourceType !== 'official-announcement'
          ) {
            throw new APIError(
              'Reporters can only file original reports or official announcements.',
              400,
              undefined,
              true,
            )
          }
          const trashing = Boolean(data.deletedAt) && !originalDoc?.deletedAt
          if (
            data.status &&
            data.status !== originalDoc?.status &&
            !['draft', 'published', 'unpublished'].includes(data.status) &&
            !(trashing && data.status === 'deleted')
          ) {
            throw new APIError(
              'Reporters can save drafts, publish or unpublish only.',
              403,
              undefined,
              true,
            )
          }
          if (data.status === 'deleted' && !trashing && originalDoc?.status !== 'deleted') {
            throw new APIError('Use Delete to remove an article.', 403, undefined, true)
          }
          // A reporter files news for their own coverage area (and the places inside it).
          const coverage = (req.user as { coverageLocation?: string | null }).coverageLocation
          if (
            data.coverageLocation &&
            (operation === 'create' || data.coverageLocation !== originalDoc?.coverageLocation) &&
            coverage !== 'all' &&
            !(coverage && withinCoverage(data.coverageLocation, [coverage as Location]))
          ) {
            throw new APIError(
              'You can only file news for your own coverage area. Ask the Super Admin to change it.',
              403,
              undefined,
              true,
            )
          }
          if (originalDoc?.deletedAt && data.deletedAt === null) {
            throw new APIError(
              'Only the Super Admin can restore deleted articles.',
              403,
              undefined,
              true,
            )
          }
        } else if (
          operation === 'create' &&
          req.user &&
          !data.author &&
          (data.newsOrigin ?? 'admin') === 'admin'
        ) {
          // Super Admin writing their own article: they are the author.
          data.author = req.user.id
          data.createdBySource = data.createdBySource ?? 'admin'
        }
        // First time it goes public: stamp the publication date.
        if (data.status === 'published' && !data.publishedAt && !originalDoc?.publishedAt) {
          data.publishedAt = now
        }
        // Keep `status` and the Trash in step (either can start it).
        const wasTrashed = Boolean(originalDoc?.deletedAt)
        const trashing = !wasTrashed && (Boolean(data.deletedAt) || data.status === 'deleted')
        const restoring = wasTrashed && data.deletedAt === null
        if (trashing) {
          data.deletedAt = data.deletedAt ?? now
          data.status = 'deleted'
          data.deletedBy = req.user?.id ?? null
        } else if (restoring) {
          data.status = 'unpublished'
          data.deletedBy = null
        }
        // Byline for the public site (visitors cannot read user accounts): a copy of the
        // author's display name, kept in step whenever the author is set or changed.
        const authorId =
          typeof data.author === 'object' && data.author ? data.author.id : data.author
        const previousId =
          typeof originalDoc?.author === 'object' && originalDoc?.author
            ? originalDoc.author.id
            : originalDoc?.author
        if (authorId && (authorId !== previousId || !originalDoc?.authorName)) {
          const author = await req.payload
            .findByID({ collection: 'users', id: authorId, depth: 0, req, overrideAccess: true })
            .catch(() => null)
          data.authorName = author?.name ?? null
        } else if (authorId === null) {
          data.authorName = null
        }
        return data
      },
      newsDrafts.keepDraftFlagInStep,
    ],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Article',
          fields: [
            {
              name: 'title',
              type: 'text',
              localized: true,
              maxLength: 200,
              // Needed when the article is created (in the language being written). Not required
              // per language afterwards: an article may exist in only one language, and saving
              // from the other language's tab must still work. The site shows "not available in
              // this language" where a title is missing.
              validate: (value: unknown, { operation }: { operation?: string }) =>
                operation === 'create' && !(typeof value === 'string' && value.trim())
                  ? 'Enter a headline.'
                  : true,
            },
            {
              name: 'summary',
              type: 'textarea',
              localized: true,
              maxLength: 400,
              admin: { description: 'Short description for cards and search results.' },
            },
            {
              // December 2026: shown when the category is "Achievement"; lists the update on the
              // "Our Achievers" page and the homepage "Village Pride" strip. The photo is the
              // update's own image (Image tab).
              name: 'achievement',
              type: 'group',
              label: 'Achievement details',
              admin: {
                condition: (data) => data?.category === 'achievement',
                description: 'Who achieved what. The photo is taken from the Image tab.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'achieverName',
                      label: 'Name of the person or team',
                      type: 'text',
                      localized: true,
                      maxLength: 120,
                      admin: { width: '50%' },
                    },
                    {
                      name: 'award',
                      label: 'Award or achievement',
                      type: 'text',
                      localized: true,
                      maxLength: 160,
                      admin: { width: '50%', placeholder: 'e.g. SSLC 98% — district topper' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'field', label: 'Field', type: 'select', options: [...achievementFields], enumName: 'enum_news_achievement_field', admin: { width: '34%' } },
                    { name: 'level', label: 'Level', type: 'select', options: [...achievementLevels], enumName: 'enum_news_achievement_level', admin: { width: '33%' } },
                    { name: 'year', label: 'Year', type: 'number', min: 1950, max: 2100, admin: { width: '33%' } },
                  ],
                },
              ],
            },
            {
              name: 'content',
              type: 'richText',
              localized: true,
              admin: {
                description:
                  'External items: leave empty unless the source explicitly permits full text.',
              },
            },
          ],
        },
        {
          label: 'Image',
          fields: [
            {
              name: 'featuredImage',
              type: 'upload',
              relationTo: 'media',
              admin: {
                description:
                  'From the Media Library. Never upload an external publisher’s photo without permission.',
              },
            },
            {
              type: 'row',
              fields: [
                { name: 'imageCaption', type: 'text', localized: true, admin: { width: '60%' } },
                {
                  name: 'imageCredit',
                  type: 'text',
                  admin: { width: '40%', description: 'Photographer / owner.' },
                },
              ],
            },
          ],
        },
        {
          label: 'Source',
          description:
            'Where this article came from. Reporter authorship and external attribution are kept separate.',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'newsOrigin',
                  access: PROTECTED,
                  type: 'select',
                  required: true,
                  defaultValue: 'admin',
                  options: [...newsOrigins],
                  admin: { width: '50%' },
                },
                {
                  name: 'sourceType',
                  type: 'select',
                  options: [...newsSourceTypes],
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'sourceName',
                  type: 'text',
                  maxLength: 160,
                  admin: {
                    width: '50%',
                    description: 'Publisher, e.g. "Press Information Bureau".',
                  },
                },
                {
                  name: 'sourceUrl',
                  type: 'text',
                  maxLength: 500,
                  admin: { width: '50%', description: 'Publisher’s home page.' },
                },
              ],
            },
            {
              name: 'originalArticleUrl',
              type: 'text',
              maxLength: 1000,
              index: true,
              admin: { description: 'Link to the original article (readers are sent here).' },
            },
            {
              name: 'sourceAttribution',
              type: 'text',
              localized: true,
              maxLength: 300,
              admin: { description: 'Credit line shown with the article, as the source requires.' },
            },
            {
              type: 'collapsible',
              label: 'External import details',
              admin: {
                initCollapsed: true,
                condition: (data) =>
                  data?.newsOrigin === 'external_api' || data?.newsOrigin === 'official_rss',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'externalSource',
                      access: PROTECTED,
                      type: 'relationship',
                      relationTo: 'news-sources',
                      admin: { width: '50%' },
                    },
                    {
                      name: 'sourcePermissionStatus',
                      access: PROTECTED,
                      type: 'select',
                      defaultValue: 'unknown',
                      options: [...contentPermissions],
                      admin: { width: '50%' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'externalArticleId',
                      access: INTERNAL,
                      type: 'text',
                      index: true,
                      admin: { width: '50%', description: 'ID given by the provider.' },
                    },
                    {
                      name: 'originalLanguage',
                      access: PROTECTED,
                      type: 'select',
                      options: [...articleLanguages],
                      admin: { width: '50%' },
                    },
                  ],
                },
                {
                  name: 'dedupeKey',
                  access: INTERNAL,
                  type: 'text',
                  unique: true,
                  index: true,
                  admin: {
                    readOnly: true,
                    description:
                      'Fingerprint used to stop the same article being imported twice (set by the sync).',
                  },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'originalPublishedAt',
                      access: PROTECTED,
                      type: 'date',
                      admin: { width: '33%', readOnly: true },
                    },
                    {
                      name: 'importedAt',
                      access: PROTECTED,
                      type: 'date',
                      admin: { width: '33%', readOnly: true },
                    },
                    {
                      name: 'lastSyncedAt',
                      access: PROTECTED,
                      type: 'date',
                      admin: { width: '34%', readOnly: true },
                    },
                  ],
                },
                {
                  name: 'reviewNote',
                  access: INTERNAL,
                  type: 'textarea',
                  admin: {
                    description: 'Why the sync held this for review (set automatically; editable).',
                  },
                },
              ],
            },
          ],
        },
        {
          // Google result and link-sharing preview (Payload SEO plugin; see fields/index.ts).
          label: 'SEO',
          fields: [seoFields],
        },
      ],
    },
    // --- Sidebar --------------------------------------------------------------------------
    // /news/nirna, /news/bidar… are the area pages, so articles may not take those addresses.
    reservedSlug(
      slugField('title', { fallback: fallbackSlug, fromKannada: false }),
      newsLocations.map((l) => l.value),
    ),
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      index: true,
      options: [...newsStatuses],
      // Its own database type: Payload's drafts field "_status" would otherwise get the same type
      // name (enum_news_status) and the two would clash (as in Development projects).
      enumName: 'enum_news_editorial_status',
      // Set by Publish / Unpublish / Delete (and by the news import), not typed here (Stage U3).
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Only “Published” is visible on the website. Changes with Publish, Unpublish and Delete.',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'village',
      options: [...newsCategories],
      admin: { position: 'sidebar' },
    },
    {
      name: 'coverageLocation',
      type: 'select',
      required: true,
      defaultValue: 'nirna',
      index: true,
      options: [...newsLocations],
      admin: {
        position: 'sidebar',
        description: 'Reporters can choose only areas within their own coverage.',
      },
    },
    {
      type: 'row',
      admin: { position: 'sidebar' },
      fields: [
        // Site-wide placement: Super Admin, or staff with News → Publish. Never reporters.
        {
          name: 'featured',
          type: 'checkbox',
          defaultValue: false,
          label: 'Featured on homepage',
          access: { create: newsPlacementField, update: newsPlacementField },
        },
        {
          name: 'showAsAnnouncement',
          type: 'checkbox',
          defaultValue: false,
          label: 'Show as announcement',
          access: { create: newsPlacementField, update: newsPlacementField },
        },
      ],
    },
    {
      name: 'publishedAt',
      access: PROTECTED,
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Set automatically when first published.',
      },
    },
    {
      // Content expiry (December 2026): off the website from this moment (access/news.ts); the
      // daily 6 AM run moves it to the Trash, deleted for good 30 days later (lib/content/expiry.ts).
      name: 'expiresAt',
      label: 'Expires on',
      type: 'date',
      index: true,
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime', timeIntervals: 15, displayFormat: 'd MMM yyyy, h:mm a' },
        description: 'Optional. At this date and time it leaves the website; the next morning (6 AM) it moves to the Trash, deleted for good 30 days later. Empty = stays.',
      },
    },
    {
      name: 'author',
      access: PROTECTED,
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'The NIRNA reporter who wrote it. Empty for external items.',
      },
    },
    {
      name: 'authorName',
      access: PROTECTED,
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Byline shown on the website (copied from the author’s account).',
      },
    },
    {
      name: 'createdBySource',
      access: PROTECTED,
      type: 'select',
      options: [
        { label: 'Reporter dashboard', value: 'reporter-dashboard' },
        { label: 'Admin panel', value: 'admin' },
        { label: 'Automatic sync', value: 'sync' },
      ],
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'deletedBy',
      access: PROTECTED,
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.deletedAt),
        description: 'Who moved it to the Trash.',
      },
    },
    assignedToField,
  ],
}, { ownTrash: true })
