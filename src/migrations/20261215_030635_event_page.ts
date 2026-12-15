import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { applyEventPage, revertEventPage } from '@/seed/updates/eventPage'

/**
 * December 2026 — event pages (/events/<slug>), one migration for the milestone.
 *
 * Schema: the Upcoming events box gets an "Event page" group of six words (When, Where, View the
 * place, Photos, "This event has ended", back link): six empty text columns on its language table
 * and the same six on its version table. The Events collection itself is unchanged (it already has
 * a slug).
 *
 * Data (src/seed/updates/eventPage.ts): fills those words in English and Kannada on the Village
 * Updates page (only empty fields). `down` clears them and removes the columns.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_when_label" varchar;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_where_label" varchar;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_place_link_label" varchar;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_gallery_heading" varchar;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_ended_notice" varchar;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD COLUMN "detail_back_label" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_when_label" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_where_label" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_place_link_label" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_gallery_heading" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_ended_notice" varchar;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD COLUMN "detail_back_label" varchar;`)
  await applyEventPage(payload, { req, log: (line) => payload.logger.info(line) })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await revertEventPage(payload, { req, log: (line) => payload.logger.info(line) })
  await db.execute(sql`
   ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_when_label";
  ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_where_label";
  ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_place_link_label";
  ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_gallery_heading";
  ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_ended_notice";
  ALTER TABLE "pages_blocks_upcoming_events_locales" DROP COLUMN "detail_back_label";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_when_label";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_where_label";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_place_link_label";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_gallery_heading";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_ended_notice";
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DROP COLUMN "detail_back_label";`)
}
