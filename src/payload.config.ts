import { postgresAdapter } from '@payloadcms/db-postgres'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { ComplaintCategories } from './collections/ComplaintCategories'
import { AuditLog } from './collections/AuditLog'
import { ContentSubmissions } from './collections/ContentSubmissions'
import { NewsSources } from './collections/NewsSources'
import { NewsSyncLogs } from './collections/NewsSyncLogs'
import { Departments } from './collections/Departments'
import { Events } from './collections/Events'
import { Facilities } from './collections/Facilities'
import { MapLocations } from './collections/MapLocations'
import { Media } from './collections/Media'
import { News } from './collections/News'
import { Pages } from './collections/Pages'
import { Places } from './collections/Places'
import { Users } from './collections/Users'
import { resolveDatabase } from './db/connection'
import { defaultLexical } from './fields/defaultLexical'
import { Footer } from './globals/Footer'
import { Header } from './globals/Header'
import { SiteSettings } from './globals/SiteSettings'
import { VillageProfile } from './globals/VillageProfile'
import { defaultLocale, localeLabels, locales } from './i18n/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

if (!process.env.PAYLOAD_SECRET) {
  throw new Error('PAYLOAD_SECRET is not set. Copy .env.example to .env and fill it in.')
}
const database = resolveDatabase()

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || '',
  admin: {
    user: Users.slug,
    components: {
      // Reporters: their dashboard on the admin home and at /admin/reporter. Super Admin: the
      // central News Management area (/admin/news) and Reporter Management (/admin/reporters).
      beforeDashboard: [
        '/components/admin/reporter/ReporterHome#ReporterHome',
        '/components/admin/news/AdminHomeNews#AdminHomeNews',
      ],
      afterNavLinks: ['/components/admin/news/AdminNewsLinks#AdminNewsLinks'],
      views: {
        reporterDashboard: {
          Component: '/components/admin/reporter/ReporterDashboardView#ReporterDashboardView',
          path: '/reporter',
          meta: { title: 'Reporter Dashboard' },
        },
        newsManagement: {
          Component: '/components/admin/news/NewsManagementView#NewsManagementView',
          path: '/news',
          meta: { title: 'News Management' },
        },
        reporters: {
          Component: '/components/admin/news/ReportersView#ReportersView',
          path: '/reporters',
          meta: { title: 'Reporters' },
        },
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
    // Website
    Pages,
    // Village
    Places,
    Facilities,
    MapLocations,
    Departments,
    // Content
    News,
    Events,
    Media,
    // Complaints (categories only; workflow in Phase 4)
    ComplaintCategories,
    // News Management (one News collection + private configuration / history)
    NewsSources,
    NewsSyncLogs,
    AuditLog,
    // Moderation
    ContentSubmissions,
    // Settings
    Users,
  ],
  globals: [SiteSettings, Header, Footer, VillageProfile],
  editor: defaultLexical,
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
  plugins: [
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
})
