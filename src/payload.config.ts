import { postgresAdapter } from '@payloadcms/db-postgres'
import { withAdminPickerNames } from './hooks/adminPickerNames'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { importExportPlugin } from '@payloadcms/plugin-import-export'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { ComplaintCategories } from './collections/ComplaintCategories'
import { DevelopmentProjects } from './collections/development/DevelopmentProjects'
import { Documents } from './collections/development/Documents'
import { FinancialYears } from './collections/development/FinancialYears'
import { FundingSources } from './collections/development/FundingSources'
import { FundTransactions } from './collections/development/FundTransactions'
import { Announcements } from './collections/development/Announcements'
import { MeetingResolutions } from './collections/development/MeetingResolutions'
import { Meetings } from './collections/development/Meetings'
import { ProjectUpdates } from './collections/development/ProjectUpdates'
import { DevelopmentTexts } from './globals/DevelopmentTexts'
import { MeetingTexts } from './globals/MeetingTexts'
import { AnnouncementTexts } from './globals/AnnouncementTexts'
import { DashboardTexts } from './globals/DashboardTexts'
import { privateDocumentsStorage } from './storage/privateDocuments'
import { ResidentSubmissions } from './collections/ResidentSubmissions'
import { SubmissionUpdates } from './collections/SubmissionUpdates'
import { AuditLog } from './collections/AuditLog'
import { ContentSubmissions } from './collections/ContentSubmissions'
import { NewsSources } from './collections/NewsSources'
import { NewsSyncLogs } from './collections/NewsSyncLogs'
import { Departments } from './collections/Departments'
import { Events } from './collections/Events'
import { Facilities } from './collections/Facilities'
import { MapLocations } from './collections/MapLocations'
import { CalendarDates } from './collections/CalendarDates'
import { ImportantContacts } from './collections/ImportantContacts'
import { Media, mayUpload } from './collections/Media'
import { News } from './collections/News'
import { Notifications } from './collections/Notifications'
import { Pages } from './collections/Pages'
import { Places } from './collections/Places'
import { Residents } from './collections/Residents'
import { ContentIndex } from './collections/ContentIndex'
import { PermissionPresets } from './collections/PermissionPresets'
import { Users } from './collections/Users'
import { superAdminOnly } from './access'
import { usesNewsAdmin } from './access/news'
import { ACTIONS, can } from './access/permissions'
import { SUBMISSION_MODULES } from './lib/residentServices/workflow'
import { restrictDocumentLocks } from './access/documentLocks'
import { hiddenUnlessSuperAdmin, isReporter, isSuperAdmin } from './access/roles'
import { accountExport, superAdminEndpoints } from './auth/accountExport'
import { limitBlobUploads } from './storage/blobUploadLimit'
import { resolveDatabase } from './db/connection'
import { guardedEmailAdapter, smtpSettings } from './email/adapter'
import { generateDescription, generateImage, generateTitle, generateURL } from './seo/generate'
import { bodyEditor } from './fields/lexical/createEditor'
import { Footer } from './globals/Footer'
import { Header } from './globals/Header'
import { AccountTexts, ResidentDashboardTexts } from './globals/AccountTexts'
import {
  ResidentComplaintsTexts,
  ResidentHistoryTexts,
  ResidentServicesNotices,
  ResidentServicesTexts,
} from './globals/ResidentServicesTexts'
import { SiteSettings } from './globals/SiteSettings'
import { VillageProfile } from './globals/VillageProfile'
import { defaultLocale, localeLabels, locales } from './i18n/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

if (!process.env.PAYLOAD_SECRET) {
  throw new Error('PAYLOAD_SECRET is not set. Copy .env.example to .env and fill it in.')
}
const database = resolveDatabase()

/**
 * Outgoing email (invitations, email confirmation, password reset, office notices) through an SMTP
 * mailbox — Gmail by default — with Payload's Nodemailer adapter, configured only by server
 * environment variables (SMTP_USER + SMTP_PASS; optional SMTP_HOST, SMTP_PORT, EMAIL_FROM,
 * EMAIL_REPLY_TO — see email/adapter.ts). Works on the live site and on this computer alike;
 * addresses reserved for tests (.local, .test, example.com…) are never emailed. Without the
 * mailbox, Payload only logs that an email was due. The connection is checked when the server
 * starts in development (a wrong password shows up in the terminal at once).
 */
const smtp = smtpSettings(process.env)
const email = smtp
  ? guardedEmailAdapter(
      nodemailerAdapter({
        defaultFromAddress: smtp.from.address,
        defaultFromName: smtp.from.name,
        skipVerify: process.env.NODE_ENV === 'production',
        transportOptions: smtp.transport,
      }),
      { replyTo: smtp.replyTo },
    )
  : undefined

/** Saved views of the News list. */
/**
 * Saved list views a non-Super Admin may use: News views for News staff and reporters, Resident
 * Submissions views for staff holding a Resident Services module (Phase 2). Nobody else.
 */
const presetLists = (user: unknown): string[] => [
  ...(usesNewsAdmin(user as never) ? ['news'] : []),
  ...(SUBMISSION_MODULES.some((m) => ACTIONS.some((a) => can(user, m, a))) ? ['resident-submissions'] : []),
]
const presetsFor = (user: unknown) => {
  const lists = presetLists(user)
  return lists.length ? { relatedCollection: { in: lists } } : false
}
/** A person's own private views ("Only me"; Payload adds them as the only user). */
const ownPresets = (user: unknown, operation: 'update' | 'delete') => {
  const allowed = presetsFor(user)
  return allowed ? { and: [allowed, { [`access.${operation}.constraint`]: { equals: 'onlyMe' } }] } : false
}

// Payload's own document-lock collection is tightened afterwards (access/documentLocks.ts).
export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || '',
  email,
  admin: {
    user: Users.slug,
    components: {
      // Show / hide buttons on every admin password box (sign-in, invitations, change password).
      providers: ['/components/admin/PasswordReveal#PasswordReveal'],
      // JioAICloud: a plain link at the end of the side navigation, opening in a new tab.
      afterNavLinks: ['/components/admin/JioAICloudLink#JioAICloudLink'],
    },
    /**
     * Payload's own dashboard, made of widgets. Each person can rearrange, resize, add or remove
     * widgets (saved in their preferences); the layout below is what they start with. The
     * built-in "collections" widget (all collections and globals as cards) stays for everyone.
     */
    dashboard: {
      widgets: [
        {
          slug: 'accounts',
          label: 'Accounts (Super Admin)',
          Component: '/components/admin/widgets/AccountsWidget#AccountsWidget',
          minWidth: 'medium',
        },
        {
          slug: 'news-overview',
          label: 'Village Updates overview (Super Admin)',
          Component: '/components/admin/widgets/NewsWidget#NewsWidget',
          minWidth: 'medium',
        },
        {
          slug: 'storage',
          label: 'Storage (Super Admin)',
          Component: '/components/admin/widgets/StorageWidget#StorageWidget',
          minWidth: 'medium',
        },
        {
          slug: 'my-articles',
          label: 'My articles (News Reporters)',
          Component: '/components/admin/widgets/MyArticlesWidget#MyArticlesWidget',
          minWidth: 'medium',
        },
      ],
      defaultLayout: ({ req }) => {
        const collections = { widgetSlug: 'collections', width: 'full' } as const
        if (isSuperAdmin(req.user)) {
          return [
            { widgetSlug: 'accounts', width: 'full' },
            { widgetSlug: 'news-overview', width: 'full' },
            { widgetSlug: 'storage', width: 'full' },
            collections,
          ]
        }
        if (isReporter(req.user)) return [{ widgetSlug: 'my-articles', width: 'full' }, collections]
        return [collections]
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' – NIRNA Admin',
    },
  },
  collections: [
    // The admin sidebar follows this order: a group appears where its first screen is listed and
    // globals come after all collections. Keep news → resident-submissions → development-projects
    // → fund-transactions → meetings → announcements → content-index → users → residents in this
    // relative order: saved list views store that list in the database, so changing it needs a
    // migration.
    // Inbox
    Notifications,
    // Content (Content Management joins this group further down)
    News,
    Events,
    Media,
    // Village (Village Profile, a global, comes last in this group)
    Places,
    Facilities,
    MapLocations,
    ImportantContacts,
    CalendarDates,
    Departments,
    // Residents: what residents send in, and how it is handled
    ResidentSubmissions,
    SubmissionUpdates,
    ComplaintCategories,
    ContentSubmissions,
    // Panchayat & Development
    DevelopmentProjects,
    ProjectUpdates,
    Documents,
    FundTransactions,
    Meetings,
    MeetingResolutions,
    Announcements,
    FundingSources,
    FinancialYears,
    // Content: Content Management (listed here only to keep the saved-views order above)
    ContentIndex,
    // Website (Header, Footer and Site Settings, globals, follow Pages)
    Pages,
    // News sync configuration and history (hidden)
    NewsSources,
    NewsSyncLogs,
    // Users & Access. Residents sign in on the public website only (never the admin panel).
    Users,
    PermissionPresets,
    Residents,
    AuditLog,
  ].map(withAdminPickerNames),
  // Saved list views ("Panchayat Staff", "Suspended"…) on Users and Residents — Super Admin only.
  /**
   * Saved list views (Payload query presets). The Super Admin manages all of them and shares
   * them. Everyone else who works with News (reporters, staff with a News switch) sees the
   * shared News views and may keep private News views of their own ("Only me") — they can
   * neither share a view nor change one somebody else made. A view only filters a list: what
   * each person can see is still decided by the collection's own access rules.
   */
  queryPresets: {
    access: {
      read: ({ req }) => (isSuperAdmin(req.user) ? true : presetsFor(req.user)),
      create: ({ req, data }) =>
        isSuperAdmin(req.user) || presetLists(req.user).includes(String(data?.relatedCollection ?? 'news')),
      update: ({ req }) => (isSuperAdmin(req.user) ? true : ownPresets(req.user, 'update')),
      delete: ({ req }) => (isSuperAdmin(req.user) ? true : ownPresets(req.user, 'delete')),
    },
    // Payload's own sharing options (Only me / Everyone / Specific users) — sharing is for the
    // Super Admin (and the server's own code, e.g. the seed). Payload checks these options again
    // on the server when a view is saved.
    constraints: {},
    filterConstraints: ({ req, options }) =>
      !req.user || isSuperAdmin(req.user)
        ? options
        : options.filter((o) => (typeof o === 'string' ? o : o.value) === 'onlyMe'),
  },
  globals: [Header, Footer, SiteSettings, VillageProfile, AccountTexts, ResidentDashboardTexts, ResidentServicesTexts, ResidentServicesNotices, ResidentComplaintsTexts, ResidentHistoryTexts, DevelopmentTexts, MeetingTexts, AnnouncementTexts, DashboardTexts],
  /**
   * Payload's built-in Folders, used by the Media library. Payload's default lets any signed-in
   * account manage folders (residents included), so access is narrowed: people who may upload see
   * the folders and file photos into them; only the Super Admin creates, renames or deletes folders.
   */
  folders: {
    collectionOverrides: [
      ({ collection }) => ({
        ...collection,
        labels: { singular: 'Folder', plural: 'Folders' },
        access: {
          ...collection.access,
          read: ({ req }) => isSuperAdmin(req.user) || mayUpload(req.user),
          readVersions: ({ req }) => isSuperAdmin(req.user),
          create: ({ req }) => isSuperAdmin(req.user),
          update: ({ req }) => isSuperAdmin(req.user),
          delete: ({ req }) => isSuperAdmin(req.user),
        },
      }),
    ],
  },
  editor: bodyEditor,
  // Content localization (Kannada + English) — see requirements §7.
  // fallback: false so missing Kannada text is visible as missing, not silently replaced (§7.4).
  localization: {
    locales: locales.map((code) => ({ code, label: localeLabels[code] })),
    defaultLocale,
    fallback: false,
  },
  secret: process.env.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: database.connectionString,
    },
    // Schema push only against the local Docker DB. Neon (production branch) uses migrations.
    push: database.push,
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  // Uploads through the server are capped at 10 MB (photos from phones fit easily). Allowed file
  // types are set per collection (Media: JPEG, PNG, WebP, AVIF, PDF — no SVG, no scripts).
  upload: { limits: { fileSize: 10 * 1024 * 1024 } },
  /**
   * GraphQL is off (Phase 1, K9, approved 21 Nov 2026): nothing on the site, the admin or the tests
   * uses it — they all use the Local API or REST. One public endpoint fewer to protect;
   * `POST /api/graphql` now answers 404. To turn it back on, remove this setting.
   */
  graphQL: { disable: true },
  plugins: [
    // Phase 3 (D1): PRIVATE storage for development documents, served only through access checks.
    privateDocumentsStorage({
      collections: ['documents'],
      token: process.env.PRIVATE_BLOB_READ_WRITE_TOKEN,
      online: database.kind !== 'local',
    }),
    /**
     * Official Payload SEO plugin: the "Auto-generate" buttons and Google preview of the SEO section
     * on Pages, Places, Facilities, News and Events. Its fields are placed in each collection's own
     * `seo` group (fields/index.ts), so no collections are listed here — listing them would add a
     * second, empty `meta` group. The plugin finds the collections through those fields.
     */
    seoPlugin({ generateTitle, generateDescription, generateImage, generateURL }),
    /**
     * CSV export of user lists (Super Admin only): downloaded straight away, never stored on the
     * server, and only the columns listed in `accountExport` — never passwords or tokens.
     */
    importExportPlugin({
      collections: [
        { slug: 'users', import: false, export: accountExport('users') },
        { slug: 'residents', import: false, export: accountExport('residents') },
      ],
      overrideExportCollection: ({ collection }) => ({
        ...collection,
        admin: { ...collection.admin, group: 'Users & Access', hidden: hiddenUnlessSuperAdmin },
        access: { read: superAdminOnly, create: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
        // The plugin's own endpoints (/api/exports/download, /export-preview) do not use the access
        // rules above: Super Admin only here too (Phase 1, K10).
        endpoints: superAdminEndpoints(collection.endpoints),
      }),
      // Importing is not used: hidden and closed to everyone.
      overrideImportCollection: ({ collection }) => ({
        ...collection,
        admin: { ...collection.admin, hidden: true },
        access: { read: () => false, create: () => false, update: () => false, delete: () => false },
      }),
    }),
    /**
     * Uploads go to Vercel Blob (public store "nirna-media", Singapore) whenever a token is
     * available — on Vercel and in local dev against Neon. The local Docker DB (tests,
     * `pnpm dev:local`) keeps using the local ./media folder so it never writes to the live store.
     */
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN) && database.kind !== 'local',
      collections: {
        // Media is public, so files are served straight from Blob's CDN (no proxy through Payload).
        media: { disablePayloadAccessControl: true },
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      // Browser → Blob directly: avoids Vercel's 4.5 MB request-body limit for phone photos.
      clientUploads: true,
      // Keep the plugin's `_objectKey` column even when the adapter is off (local DB / tests),
      // so the local schema matches Neon's migrations.
      alwaysInsertFields: true,
    }),
  ],
}).then(restrictDocumentLocks).then(limitBlobUploads)
