import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_resident_services_items_service" AS ENUM('complaints', 'feedback', 'projectSuggestions', 'notifications', 'submissions');
  CREATE TYPE "public"."enum__pages_v_blocks_resident_services_items_service" AS ENUM('complaints', 'feedback', 'projectSuggestions', 'notifications', 'submissions');
  ALTER TABLE "pages_blocks_resident_services_items" ADD COLUMN "service" "enum_pages_blocks_resident_services_items_service";
  ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "other_language_text" varchar;
  ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "other_language_link" varchar;
  ALTER TABLE "_pages_v_blocks_resident_services_items" ADD COLUMN "service" "enum__pages_v_blocks_resident_services_items_service";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "other_language_text" varchar;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "other_language_link" varchar;
  ALTER TABLE "dashboard_texts_locales" ADD COLUMN "dashboard_no_projects_yet" varchar;
  ALTER TABLE "dashboard_texts_locales" ADD COLUMN "dashboard_no_finance_yet" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_resident_services_items" DROP COLUMN "service";
  ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "other_language_text";
  ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "other_language_link";
  ALTER TABLE "_pages_v_blocks_resident_services_items" DROP COLUMN "service";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "other_language_text";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "other_language_link";
  ALTER TABLE "dashboard_texts_locales" DROP COLUMN "dashboard_no_projects_yet";
  ALTER TABLE "dashboard_texts_locales" DROP COLUMN "dashboard_no_finance_yet";
  DROP TYPE "public"."enum_pages_blocks_resident_services_items_service";
  DROP TYPE "public"."enum__pages_v_blocks_resident_services_items_service";`)
}
