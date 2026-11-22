import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_pages_blocks_category_intro_stats_icon" ADD VALUE 'church' BEFORE 'education';
  ALTER TYPE "public"."enum_pages_blocks_category_intro_stats_icon" ADD VALUE 'masjid' BEFORE 'education';
  ALTER TYPE "public"."enum_pages_blocks_category_cards_cards_icon" ADD VALUE 'church' BEFORE 'education';
  ALTER TYPE "public"."enum_pages_blocks_category_cards_cards_icon" ADD VALUE 'masjid' BEFORE 'education';
  ALTER TYPE "public"."enum_pages_blocks_place_directory_categories" ADD VALUE 'church' BEFORE 'historical';
  ALTER TYPE "public"."enum_pages_blocks_place_directory_categories" ADD VALUE 'masjid' BEFORE 'historical';
  ALTER TYPE "public"."enum_dir_cat_filter_cats" ADD VALUE 'church' BEFORE 'historical';
  ALTER TYPE "public"."enum_dir_cat_filter_cats" ADD VALUE 'masjid' BEFORE 'historical';
  ALTER TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon" ADD VALUE 'church' BEFORE 'education';
  ALTER TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon" ADD VALUE 'masjid' BEFORE 'education';
  ALTER TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon" ADD VALUE 'church' BEFORE 'education';
  ALTER TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon" ADD VALUE 'masjid' BEFORE 'education';
  ALTER TYPE "public"."enum__pages_v_blocks_place_directory_categories" ADD VALUE 'church' BEFORE 'historical';
  ALTER TYPE "public"."enum__pages_v_blocks_place_directory_categories" ADD VALUE 'masjid' BEFORE 'historical';
  ALTER TYPE "public"."enum_places_category" ADD VALUE 'church' BEFORE 'historical';
  ALTER TYPE "public"."enum_places_category" ADD VALUE 'masjid' BEFORE 'historical';
  ALTER TYPE "public"."enum__places_v_version_category" ADD VALUE 'church' BEFORE 'historical';
  ALTER TYPE "public"."enum__places_v_version_category" ADD VALUE 'masjid' BEFORE 'historical';
  ALTER TYPE "public"."enum_map_locations_category" ADD VALUE 'church' BEFORE 'bank';
  ALTER TYPE "public"."enum_map_locations_category" ADD VALUE 'masjid' BEFORE 'bank';
  ALTER TYPE "public"."enum__map_locations_v_version_category" ADD VALUE 'church' BEFORE 'bank';
  ALTER TYPE "public"."enum__map_locations_v_version_category" ADD VALUE 'masjid' BEFORE 'bank';
  ALTER TABLE "pages_blocks_village_map_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "pages_blocks_village_map_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "pages_blocks_village_map_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "pages_blocks_featured_places_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "pages_blocks_featured_places_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "pages_blocks_featured_places_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "pages_blocks_category_map_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "pages_blocks_category_map_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "pages_blocks_category_map_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "_pages_v_blocks_village_map_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "_pages_v_blocks_village_map_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "_pages_v_blocks_village_map_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "_pages_v_blocks_featured_places_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "_pages_v_blocks_featured_places_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "_pages_v_blocks_featured_places_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "_pages_v_blocks_category_map_locales" ADD COLUMN "temple_label" varchar;
  ALTER TABLE "_pages_v_blocks_category_map_locales" ADD COLUMN "church_label" varchar;
  ALTER TABLE "_pages_v_blocks_category_map_locales" ADD COLUMN "masjid_label" varchar;
  ALTER TABLE "account_texts_locales" ADD COLUMN "login_show_password" varchar;
  ALTER TABLE "account_texts_locales" ADD COLUMN "login_hide_password" varchar;`)
}

/**
 * Rollback: only before any Church or Masjid is saved (and before a Place Directory or icon uses
 * them); recreating the old lists fails on purpose otherwise (nothing is deleted).
 */
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_category_intro_stats" ALTER COLUMN "icon" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_category_intro_stats" ALTER COLUMN "icon" SET DEFAULT 'temples'::text;
  DROP TYPE "public"."enum_pages_blocks_category_intro_stats_icon";
  CREATE TYPE "public"."enum_pages_blocks_category_intro_stats_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  ALTER TABLE "pages_blocks_category_intro_stats" ALTER COLUMN "icon" SET DEFAULT 'temples'::"public"."enum_pages_blocks_category_intro_stats_icon";
  ALTER TABLE "pages_blocks_category_intro_stats" ALTER COLUMN "icon" SET DATA TYPE "public"."enum_pages_blocks_category_intro_stats_icon" USING "icon"::"public"."enum_pages_blocks_category_intro_stats_icon";
  ALTER TABLE "pages_blocks_category_cards_cards" ALTER COLUMN "icon" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_category_cards_cards" ALTER COLUMN "icon" SET DEFAULT 'temples'::text;
  DROP TYPE "public"."enum_pages_blocks_category_cards_cards_icon";
  CREATE TYPE "public"."enum_pages_blocks_category_cards_cards_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  ALTER TABLE "pages_blocks_category_cards_cards" ALTER COLUMN "icon" SET DEFAULT 'temples'::"public"."enum_pages_blocks_category_cards_cards_icon";
  ALTER TABLE "pages_blocks_category_cards_cards" ALTER COLUMN "icon" SET DATA TYPE "public"."enum_pages_blocks_category_cards_cards_icon" USING "icon"::"public"."enum_pages_blocks_category_cards_cards_icon";
  ALTER TABLE "pages_blocks_place_directory_categories" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_pages_blocks_place_directory_categories";
  CREATE TYPE "public"."enum_pages_blocks_place_directory_categories" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  ALTER TABLE "pages_blocks_place_directory_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum_pages_blocks_place_directory_categories" USING "value"::"public"."enum_pages_blocks_place_directory_categories";
  ALTER TABLE "dir_cat_filter_cats" ALTER COLUMN "value" SET DATA TYPE text;
  ALTER TABLE "_dir_cat_filter_cats_v" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_dir_cat_filter_cats";
  CREATE TYPE "public"."enum_dir_cat_filter_cats" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  ALTER TABLE "dir_cat_filter_cats" ALTER COLUMN "value" SET DATA TYPE "public"."enum_dir_cat_filter_cats" USING "value"::"public"."enum_dir_cat_filter_cats";
  ALTER TABLE "_dir_cat_filter_cats_v" ALTER COLUMN "value" SET DATA TYPE "public"."enum_dir_cat_filter_cats" USING "value"::"public"."enum_dir_cat_filter_cats";
  ALTER TABLE "_pages_v_blocks_category_intro_stats" ALTER COLUMN "icon" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_category_intro_stats" ALTER COLUMN "icon" SET DEFAULT 'temples'::text;
  DROP TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon";
  CREATE TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  ALTER TABLE "_pages_v_blocks_category_intro_stats" ALTER COLUMN "icon" SET DEFAULT 'temples'::"public"."enum__pages_v_blocks_category_intro_stats_icon";
  ALTER TABLE "_pages_v_blocks_category_intro_stats" ALTER COLUMN "icon" SET DATA TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon" USING "icon"::"public"."enum__pages_v_blocks_category_intro_stats_icon";
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ALTER COLUMN "icon" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ALTER COLUMN "icon" SET DEFAULT 'temples'::text;
  DROP TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon";
  CREATE TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ALTER COLUMN "icon" SET DEFAULT 'temples'::"public"."enum__pages_v_blocks_category_cards_cards_icon";
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ALTER COLUMN "icon" SET DATA TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon" USING "icon"::"public"."enum__pages_v_blocks_category_cards_cards_icon";
  ALTER TABLE "_pages_v_blocks_place_directory_categories" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum__pages_v_blocks_place_directory_categories";
  CREATE TYPE "public"."enum__pages_v_blocks_place_directory_categories" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  ALTER TABLE "_pages_v_blocks_place_directory_categories" ALTER COLUMN "value" SET DATA TYPE "public"."enum__pages_v_blocks_place_directory_categories" USING "value"::"public"."enum__pages_v_blocks_place_directory_categories";
  ALTER TABLE "places" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_places_category";
  CREATE TYPE "public"."enum_places_category" AS ENUM('temple', 'historical', 'landmark', 'public');
  ALTER TABLE "places" ALTER COLUMN "category" SET DATA TYPE "public"."enum_places_category" USING "category"::"public"."enum_places_category";
  ALTER TABLE "_places_v" ALTER COLUMN "version_category" SET DATA TYPE text;
  DROP TYPE "public"."enum__places_v_version_category";
  CREATE TYPE "public"."enum__places_v_version_category" AS ENUM('temple', 'historical', 'landmark', 'public');
  ALTER TABLE "_places_v" ALTER COLUMN "version_category" SET DATA TYPE "public"."enum__places_v_version_category" USING "version_category"::"public"."enum__places_v_version_category";
  ALTER TABLE "map_locations" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_map_locations_category";
  CREATE TYPE "public"."enum_map_locations_category" AS ENUM('school', 'college', 'hospital', 'temple', 'bank', 'bus-stop', 'public-facility', 'landmark');
  ALTER TABLE "map_locations" ALTER COLUMN "category" SET DATA TYPE "public"."enum_map_locations_category" USING "category"::"public"."enum_map_locations_category";
  ALTER TABLE "_map_locations_v" ALTER COLUMN "version_category" SET DATA TYPE text;
  DROP TYPE "public"."enum__map_locations_v_version_category";
  CREATE TYPE "public"."enum__map_locations_v_version_category" AS ENUM('school', 'college', 'hospital', 'temple', 'bank', 'bus-stop', 'public-facility', 'landmark');
  ALTER TABLE "_map_locations_v" ALTER COLUMN "version_category" SET DATA TYPE "public"."enum__map_locations_v_version_category" USING "version_category"::"public"."enum__map_locations_v_version_category";
  ALTER TABLE "pages_blocks_village_map_locales" DROP COLUMN "temple_label";
  ALTER TABLE "pages_blocks_village_map_locales" DROP COLUMN "church_label";
  ALTER TABLE "pages_blocks_village_map_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "pages_blocks_featured_places_locales" DROP COLUMN "temple_label";
  ALTER TABLE "pages_blocks_featured_places_locales" DROP COLUMN "church_label";
  ALTER TABLE "pages_blocks_featured_places_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "pages_blocks_category_map_locales" DROP COLUMN "temple_label";
  ALTER TABLE "pages_blocks_category_map_locales" DROP COLUMN "church_label";
  ALTER TABLE "pages_blocks_category_map_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "_pages_v_blocks_village_map_locales" DROP COLUMN "temple_label";
  ALTER TABLE "_pages_v_blocks_village_map_locales" DROP COLUMN "church_label";
  ALTER TABLE "_pages_v_blocks_village_map_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "_pages_v_blocks_featured_places_locales" DROP COLUMN "temple_label";
  ALTER TABLE "_pages_v_blocks_featured_places_locales" DROP COLUMN "church_label";
  ALTER TABLE "_pages_v_blocks_featured_places_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "_pages_v_blocks_category_map_locales" DROP COLUMN "temple_label";
  ALTER TABLE "_pages_v_blocks_category_map_locales" DROP COLUMN "church_label";
  ALTER TABLE "_pages_v_blocks_category_map_locales" DROP COLUMN "masjid_label";
  ALTER TABLE "account_texts_locales" DROP COLUMN "login_show_password";
  ALTER TABLE "account_texts_locales" DROP COLUMN "login_hide_password";`)
}
