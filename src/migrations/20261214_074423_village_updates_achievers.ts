import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { applyVillageUpdates, revertVillageUpdates } from '@/seed/updates/villageUpdates'

/**
 * December 2026 — "Village Updates" and "Our Achievers" (one migration for the milestone).
 *
 * Schema: News gets the category "Achievement" and its details (name, award, field, level, year);
 * the News portal block gets an "Achievement" label and an area-filter switch; two new page
 * blocks: "Achievers list" and "Village Pride".
 *
 * Data:
 * - Every news item that came from the outside news API / RSS feeds is set to "Archived" (off the
 *   website, still in the admin). Their previous status is kept in
 *   "nirna_backup"."archived_outside_news" (its own schema, so Payload's dev schema push leaves
 *   it alone) and `down` restores each one exactly.
 * - Content (src/seed/updates/villageUpdates.ts): News page and menu renamed "Village Updates",
 *   homepage "Village Pride" strip, new "Our Achievers" page and menu entry.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_village_pride_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_village_pride_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_news_achievement_field" AS ENUM('education', 'sports', 'agriculture', 'arts', 'government-job', 'defence', 'social-service', 'other');
  CREATE TYPE "public"."enum_news_achievement_level" AS ENUM('village', 'taluk', 'district', 'state', 'national', 'international');
  ALTER TYPE "public"."enum_news_category" ADD VALUE 'achievement' BEFORE 'other';
  ALTER TYPE "public"."enum__news_v_version_category" ADD VALUE 'achievement' BEFORE 'other';
  ALTER TYPE "public"."enum_news_sources_default_category" ADD VALUE 'achievement' BEFORE 'other';
  CREATE TABLE "pages_blocks_village_pride" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"cta_type" "enum_pages_blocks_village_pride_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_village_pride_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_achievers_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"page_size" numeric DEFAULT 12,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_achievers_list_locales" (
  	"all_fields_label" varchar,
  	"all_years_label" varchar,
  	"year_label" varchar,
  	"education_label" varchar,
  	"sports_label" varchar,
  	"agriculture_label" varchar,
  	"arts_label" varchar,
  	"government_job_label" varchar,
  	"defence_label" varchar,
  	"social_service_label" varchar,
  	"other_label" varchar,
  	"village_level" varchar,
  	"taluk_level" varchar,
  	"district_level" varchar,
  	"state_level" varchar,
  	"national_level" varchar,
  	"international_level" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"previous_label" varchar,
  	"next_label" varchar,
  	"page_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_village_pride" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"cta_type" "enum__pages_v_blocks_village_pride_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_village_pride_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_achievers_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"page_size" numeric DEFAULT 12,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_achievers_list_locales" (
  	"all_fields_label" varchar,
  	"all_years_label" varchar,
  	"year_label" varchar,
  	"education_label" varchar,
  	"sports_label" varchar,
  	"agriculture_label" varchar,
  	"arts_label" varchar,
  	"government_job_label" varchar,
  	"defence_label" varchar,
  	"social_service_label" varchar,
  	"other_label" varchar,
  	"village_level" varchar,
  	"taluk_level" varchar,
  	"district_level" varchar,
  	"state_level" varchar,
  	"national_level" varchar,
  	"international_level" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"previous_label" varchar,
  	"next_label" varchar,
  	"page_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "pages_blocks_news_portal" ADD COLUMN "show_location_filters" boolean DEFAULT false;
  ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "achievement_label" varchar;
  ALTER TABLE "_pages_v_blocks_news_portal" ADD COLUMN "show_location_filters" boolean DEFAULT false;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "achievement_label" varchar;
  ALTER TABLE "news" ADD COLUMN "achievement_field" "enum_news_achievement_field";
  ALTER TABLE "news" ADD COLUMN "achievement_level" "enum_news_achievement_level";
  ALTER TABLE "news" ADD COLUMN "achievement_year" numeric;
  ALTER TABLE "news_locales" ADD COLUMN "achievement_achiever_name" varchar;
  ALTER TABLE "news_locales" ADD COLUMN "achievement_award" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_achievement_field" "enum_news_achievement_field";
  ALTER TABLE "_news_v" ADD COLUMN "version_achievement_level" "enum_news_achievement_level";
  ALTER TABLE "_news_v" ADD COLUMN "version_achievement_year" numeric;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_achievement_achiever_name" varchar;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_achievement_award" varchar;
  ALTER TABLE "pages_blocks_village_pride" ADD CONSTRAINT "pages_blocks_village_pride_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_village_pride_locales" ADD CONSTRAINT "pages_blocks_village_pride_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_village_pride"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_achievers_list" ADD CONSTRAINT "pages_blocks_achievers_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_achievers_list_locales" ADD CONSTRAINT "pages_blocks_achievers_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_achievers_list"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_village_pride" ADD CONSTRAINT "_pages_v_blocks_village_pride_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_village_pride_locales" ADD CONSTRAINT "_pages_v_blocks_village_pride_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_village_pride"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_achievers_list" ADD CONSTRAINT "_pages_v_blocks_achievers_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_achievers_list_locales" ADD CONSTRAINT "_pages_v_blocks_achievers_list_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_achievers_list"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_village_pride_order_idx" ON "pages_blocks_village_pride" USING btree ("_order");
  CREATE INDEX "pages_blocks_village_pride_parent_id_idx" ON "pages_blocks_village_pride" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_village_pride_path_idx" ON "pages_blocks_village_pride" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_village_pride_locales_locale_parent_id_unique" ON "pages_blocks_village_pride_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_village_pride_locales_parent_id_idx" ON "pages_blocks_village_pride_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_achievers_list_order_idx" ON "pages_blocks_achievers_list" USING btree ("_order");
  CREATE INDEX "pages_blocks_achievers_list_parent_id_idx" ON "pages_blocks_achievers_list" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_achievers_list_path_idx" ON "pages_blocks_achievers_list" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_achievers_list_locales_locale_parent_id_unique" ON "pages_blocks_achievers_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_achievers_list_locales_parent_id_idx" ON "pages_blocks_achievers_list_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_village_pride_order_idx" ON "_pages_v_blocks_village_pride" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_village_pride_parent_id_idx" ON "_pages_v_blocks_village_pride" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_village_pride_path_idx" ON "_pages_v_blocks_village_pride" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_village_pride_locales_locale_parent_id_uniqu" ON "_pages_v_blocks_village_pride_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_village_pride_locales_parent_id_idx" ON "_pages_v_blocks_village_pride_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_achievers_list_order_idx" ON "_pages_v_blocks_achievers_list" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_achievers_list_parent_id_idx" ON "_pages_v_blocks_achievers_list" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_achievers_list_path_idx" ON "_pages_v_blocks_achievers_list" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_achievers_list_locales_locale_parent_id_uniq" ON "_pages_v_blocks_achievers_list_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_achievers_list_locales_parent_id_idx" ON "_pages_v_blocks_achievers_list_locales" USING btree ("_parent_id");`)
  // Outside news off the website (kept, restorable).
  await db.execute(sql`
    CREATE SCHEMA IF NOT EXISTS "nirna_backup";
    CREATE TABLE IF NOT EXISTS "nirna_backup"."archived_outside_news" ("id" integer PRIMARY KEY, "status" text NOT NULL);
    INSERT INTO "nirna_backup"."archived_outside_news" ("id", "status")
      SELECT "id", "status"::text FROM "news"
      WHERE "news_origin" IN ('external_api', 'official_rss') AND "status"::text <> 'archived'
      ON CONFLICT ("id") DO NOTHING;
    UPDATE "news" SET "status" = 'archived'
      WHERE "id" IN (SELECT "id" FROM "nirna_backup"."archived_outside_news");
    UPDATE "_news_v" SET "version_status" = 'archived'
      WHERE "latest" = true AND "parent_id" IN (SELECT "id" FROM "nirna_backup"."archived_outside_news");`)
  await applyVillageUpdates(payload, { req, log: (line) => payload.logger.info(line) })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await revertVillageUpdates(payload, { req, log: (line) => payload.logger.info(line) })
  await db.execute(sql`
    UPDATE "news" n SET "status" = a."status"::"enum_news_editorial_status"
      FROM "nirna_backup"."archived_outside_news" a WHERE n."id" = a."id" AND n."status" = 'archived';
    UPDATE "_news_v" v SET "version_status" = a."status"::"enum_news_editorial_status"
      FROM "nirna_backup"."archived_outside_news" a WHERE v."parent_id" = a."id" AND v."latest" = true AND v."version_status" = 'archived';
    DROP TABLE "nirna_backup"."archived_outside_news";
    DROP SCHEMA IF EXISTS "nirna_backup";
    -- The category "Achievement" goes away: such items become "Other".
    UPDATE "news" SET "category" = 'other' WHERE "category" = 'achievement';
    UPDATE "_news_v" SET "version_category" = 'other' WHERE "version_category" = 'achievement';
    UPDATE "news_sources" SET "default_category" = 'other' WHERE "default_category" = 'achievement';`)
  await db.execute(sql`
   DROP TABLE "pages_blocks_village_pride" CASCADE;
  DROP TABLE "pages_blocks_village_pride_locales" CASCADE;
  DROP TABLE "pages_blocks_achievers_list" CASCADE;
  DROP TABLE "pages_blocks_achievers_list_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_village_pride" CASCADE;
  DROP TABLE "_pages_v_blocks_village_pride_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_achievers_list" CASCADE;
  DROP TABLE "_pages_v_blocks_achievers_list_locales" CASCADE;
  ALTER TABLE "news" ALTER COLUMN "category" SET DATA TYPE text;
  ALTER TABLE "news" ALTER COLUMN "category" SET DEFAULT 'village'::text;
  DROP TYPE "public"."enum_news_category";
  CREATE TYPE "public"."enum_news_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  ALTER TABLE "news" ALTER COLUMN "category" SET DEFAULT 'village'::"public"."enum_news_category";
  ALTER TABLE "news" ALTER COLUMN "category" SET DATA TYPE "public"."enum_news_category" USING "category"::"public"."enum_news_category";
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DATA TYPE text;
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DEFAULT 'village'::text;
  DROP TYPE "public"."enum__news_v_version_category";
  CREATE TYPE "public"."enum__news_v_version_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DEFAULT 'village'::"public"."enum__news_v_version_category";
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DATA TYPE "public"."enum__news_v_version_category" USING "version_category"::"public"."enum__news_v_version_category";
  ALTER TABLE "news_sources" ALTER COLUMN "default_category" SET DATA TYPE text;
  ALTER TABLE "news_sources" ALTER COLUMN "default_category" SET DEFAULT 'other'::text;
  DROP TYPE "public"."enum_news_sources_default_category";
  CREATE TYPE "public"."enum_news_sources_default_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  ALTER TABLE "news_sources" ALTER COLUMN "default_category" SET DEFAULT 'other'::"public"."enum_news_sources_default_category";
  ALTER TABLE "news_sources" ALTER COLUMN "default_category" SET DATA TYPE "public"."enum_news_sources_default_category" USING "default_category"::"public"."enum_news_sources_default_category";
  ALTER TABLE "pages_blocks_news_portal" DROP COLUMN "show_location_filters";
  ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "achievement_label";
  ALTER TABLE "_pages_v_blocks_news_portal" DROP COLUMN "show_location_filters";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "achievement_label";
  ALTER TABLE "news" DROP COLUMN "achievement_field";
  ALTER TABLE "news" DROP COLUMN "achievement_level";
  ALTER TABLE "news" DROP COLUMN "achievement_year";
  ALTER TABLE "news_locales" DROP COLUMN "achievement_achiever_name";
  ALTER TABLE "news_locales" DROP COLUMN "achievement_award";
  ALTER TABLE "_news_v" DROP COLUMN "version_achievement_field";
  ALTER TABLE "_news_v" DROP COLUMN "version_achievement_level";
  ALTER TABLE "_news_v" DROP COLUMN "version_achievement_year";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_achievement_achiever_name";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_achievement_award";
  DROP TYPE "public"."enum_pages_blocks_village_pride_cta_type";
  DROP TYPE "public"."enum__pages_v_blocks_village_pride_cta_type";
  DROP TYPE "public"."enum_news_achievement_field";
  DROP TYPE "public"."enum_news_achievement_level";`)
}
