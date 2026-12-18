import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_calendar_dates_weekdays" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum_calendar_dates_changes_action" AS ENUM('cancelled', 'moved');
  CREATE TYPE "public"."enum_calendar_dates_repeat" AS ENUM('none', 'weekly', 'monthly');
  CREATE TYPE "public"."enum_calendar_dates_kind" AS ENUM('health', 'deadline', 'school', 'event', 'other');
  CREATE TYPE "public"."enum_calendar_dates_date_status" AS ENUM('scheduled', 'postponed', 'cancelled');
  CREATE TYPE "public"."enum_calendar_dates_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_calendar_dates_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__calendar_dates_v_version_weekdays" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TYPE "public"."enum__calendar_dates_v_version_changes_action" AS ENUM('cancelled', 'moved');
  CREATE TYPE "public"."enum__calendar_dates_v_version_repeat" AS ENUM('none', 'weekly', 'monthly');
  CREATE TYPE "public"."enum__calendar_dates_v_version_kind" AS ENUM('health', 'deadline', 'school', 'event', 'other');
  CREATE TYPE "public"."enum__calendar_dates_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__calendar_dates_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__calendar_dates_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_pages_blocks_village_calendar_variant" AS ENUM('page', 'home');
  CREATE TYPE "public"."enum__pages_v_blocks_village_calendar_variant" AS ENUM('page', 'home');
  ALTER TYPE "public"."enum_content_index_content_type" ADD VALUE 'calendar-dates' BEFORE 'development-projects';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'calendar-dates' BEFORE 'feedback';
  ALTER TYPE "public"."enum_permission_presets_permissions_module" ADD VALUE 'calendar-dates' BEFORE 'feedback';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'calendar-dates' BEFORE 'media';
  CREATE TABLE "calendar_dates_weekdays" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_calendar_dates_weekdays",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "calendar_dates_changes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"day" timestamp(3) with time zone,
  	"action" "enum_calendar_dates_changes_action" DEFAULT 'cancelled',
  	"moved_to" timestamp(3) with time zone
  );
  
  CREATE TABLE "calendar_dates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone,
  	"end_date" timestamp(3) with time zone,
  	"all_day" boolean DEFAULT true,
  	"start_time" timestamp(3) with time zone,
  	"end_time" timestamp(3) with time zone,
  	"place_id" integer,
  	"repeat" "enum_calendar_dates_repeat" DEFAULT 'none',
  	"month_day" numeric,
  	"repeat_until" timestamp(3) with time zone,
  	"kind" "enum_calendar_dates_kind" DEFAULT 'other',
  	"status" "enum_calendar_dates_date_status" DEFAULT 'scheduled',
  	"review_status" "enum_calendar_dates_review_status" DEFAULT 'none',
  	"review_request_note" varchar,
  	"review_submitted_by_id" integer,
  	"review_submitted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_calendar_dates_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "calendar_dates_locales" (
  	"title" varchar,
  	"location" varchar,
  	"note" varchar,
  	"status_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_calendar_dates_v_version_weekdays" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__calendar_dates_v_version_weekdays",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_calendar_dates_v_version_changes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" timestamp(3) with time zone,
  	"action" "enum__calendar_dates_v_version_changes_action" DEFAULT 'cancelled',
  	"moved_to" timestamp(3) with time zone,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_calendar_dates_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_date" timestamp(3) with time zone,
  	"version_end_date" timestamp(3) with time zone,
  	"version_all_day" boolean DEFAULT true,
  	"version_start_time" timestamp(3) with time zone,
  	"version_end_time" timestamp(3) with time zone,
  	"version_place_id" integer,
  	"version_repeat" "enum__calendar_dates_v_version_repeat" DEFAULT 'none',
  	"version_month_day" numeric,
  	"version_repeat_until" timestamp(3) with time zone,
  	"version_kind" "enum__calendar_dates_v_version_kind" DEFAULT 'other',
  	"version_status" "enum_calendar_dates_date_status" DEFAULT 'scheduled',
  	"version_review_status" "enum__calendar_dates_v_version_review_status" DEFAULT 'none',
  	"version_review_request_note" varchar,
  	"version_review_submitted_by_id" integer,
  	"version_review_submitted_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__calendar_dates_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__calendar_dates_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_calendar_dates_v_locales" (
  	"version_title" varchar,
  	"version_location" varchar,
  	"version_note" varchar,
  	"version_status_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pages_blocks_village_calendar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"variant" "enum_pages_blocks_village_calendar_variant" DEFAULT 'page',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_village_calendar_locales" (
  	"heading" varchar,
  	"link_label" varchar,
  	"labels_today_label" varchar,
  	"labels_next_days_label" varchar,
  	"labels_later_label" varchar,
  	"labels_earlier_label" varchar,
  	"labels_all_label" varchar,
  	"labels_all_day_label" varchar,
  	"labels_days_label" varchar,
  	"labels_until_label" varchar,
  	"labels_every_label" varchar,
  	"labels_monthly_label" varchar,
  	"labels_postponed_label" varchar,
  	"labels_cancelled_label" varchar,
  	"labels_moved_label" varchar,
  	"labels_add_to_phone_label" varchar,
  	"labels_share_label" varchar,
  	"labels_details_label" varchar,
  	"labels_close_label" varchar,
  	"labels_prev_week_label" varchar,
  	"labels_next_week_label" varchar,
  	"labels_empty_text" varchar,
  	"groups_event" varchar,
  	"groups_gram_sabha" varchar,
  	"groups_health" varchar,
  	"groups_deadline" varchar,
  	"groups_school" varchar,
  	"groups_notice" varchar,
  	"groups_other" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_village_calendar" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"variant" "enum__pages_v_blocks_village_calendar_variant" DEFAULT 'page',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_village_calendar_locales" (
  	"heading" varchar,
  	"link_label" varchar,
  	"labels_today_label" varchar,
  	"labels_next_days_label" varchar,
  	"labels_later_label" varchar,
  	"labels_earlier_label" varchar,
  	"labels_all_label" varchar,
  	"labels_all_day_label" varchar,
  	"labels_days_label" varchar,
  	"labels_until_label" varchar,
  	"labels_every_label" varchar,
  	"labels_monthly_label" varchar,
  	"labels_postponed_label" varchar,
  	"labels_cancelled_label" varchar,
  	"labels_moved_label" varchar,
  	"labels_add_to_phone_label" varchar,
  	"labels_share_label" varchar,
  	"labels_details_label" varchar,
  	"labels_close_label" varchar,
  	"labels_prev_week_label" varchar,
  	"labels_next_week_label" varchar,
  	"labels_empty_text" varchar,
  	"groups_event" varchar,
  	"groups_gram_sabha" varchar,
  	"groups_health" varchar,
  	"groups_deadline" varchar,
  	"groups_school" varchar,
  	"groups_notice" varchar,
  	"groups_other" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "announcements" ADD COLUMN "calendar_date" timestamp(3) with time zone;
  ALTER TABLE "announcements" ADD COLUMN "calendar_end_date" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_calendar_date" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_calendar_end_date" timestamp(3) with time zone;
  ALTER TABLE "content_index_rels" ADD COLUMN "calendar_dates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "calendar_dates_id" integer;
  ALTER TABLE "calendar_dates_weekdays" ADD CONSTRAINT "calendar_dates_weekdays_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."calendar_dates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "calendar_dates_changes" ADD CONSTRAINT "calendar_dates_changes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."calendar_dates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "calendar_dates" ADD CONSTRAINT "calendar_dates_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "calendar_dates" ADD CONSTRAINT "calendar_dates_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "calendar_dates_locales" ADD CONSTRAINT "calendar_dates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."calendar_dates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v_version_weekdays" ADD CONSTRAINT "_calendar_dates_v_version_weekdays_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_calendar_dates_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v_version_changes" ADD CONSTRAINT "_calendar_dates_v_version_changes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_calendar_dates_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v" ADD CONSTRAINT "_calendar_dates_v_parent_id_calendar_dates_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."calendar_dates"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v" ADD CONSTRAINT "_calendar_dates_v_version_place_id_places_id_fk" FOREIGN KEY ("version_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v" ADD CONSTRAINT "_calendar_dates_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_calendar_dates_v_locales" ADD CONSTRAINT "_calendar_dates_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_calendar_dates_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_village_calendar" ADD CONSTRAINT "pages_blocks_village_calendar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_village_calendar_locales" ADD CONSTRAINT "pages_blocks_village_calendar_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_village_calendar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_village_calendar" ADD CONSTRAINT "_pages_v_blocks_village_calendar_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_village_calendar_locales" ADD CONSTRAINT "_pages_v_blocks_village_calendar_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_village_calendar"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "calendar_dates_weekdays_order_idx" ON "calendar_dates_weekdays" USING btree ("order");
  CREATE INDEX "calendar_dates_weekdays_parent_idx" ON "calendar_dates_weekdays" USING btree ("parent_id");
  CREATE INDEX "calendar_dates_changes_order_idx" ON "calendar_dates_changes" USING btree ("_order");
  CREATE INDEX "calendar_dates_changes_parent_id_idx" ON "calendar_dates_changes" USING btree ("_parent_id");
  CREATE INDEX "calendar_dates_date_idx" ON "calendar_dates" USING btree ("date");
  CREATE INDEX "calendar_dates_place_idx" ON "calendar_dates" USING btree ("place_id");
  CREATE INDEX "calendar_dates_review_submitted_by_idx" ON "calendar_dates" USING btree ("review_submitted_by_id");
  CREATE INDEX "calendar_dates_updated_at_idx" ON "calendar_dates" USING btree ("updated_at");
  CREATE INDEX "calendar_dates_created_at_idx" ON "calendar_dates" USING btree ("created_at");
  CREATE INDEX "calendar_dates_deleted_at_idx" ON "calendar_dates" USING btree ("deleted_at");
  CREATE INDEX "calendar_dates__status_idx" ON "calendar_dates" USING btree ("_status");
  CREATE UNIQUE INDEX "calendar_dates_locales_locale_parent_id_unique" ON "calendar_dates_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "calendar_dates_locales_parent_id_idx" ON "calendar_dates_locales" USING btree ("_parent_id");
  CREATE INDEX "_calendar_dates_v_version_weekdays_order_idx" ON "_calendar_dates_v_version_weekdays" USING btree ("order");
  CREATE INDEX "_calendar_dates_v_version_weekdays_parent_idx" ON "_calendar_dates_v_version_weekdays" USING btree ("parent_id");
  CREATE INDEX "_calendar_dates_v_version_changes_order_idx" ON "_calendar_dates_v_version_changes" USING btree ("_order");
  CREATE INDEX "_calendar_dates_v_version_changes_parent_id_idx" ON "_calendar_dates_v_version_changes" USING btree ("_parent_id");
  CREATE INDEX "_calendar_dates_v_parent_idx" ON "_calendar_dates_v" USING btree ("parent_id");
  CREATE INDEX "_calendar_dates_v_version_version_date_idx" ON "_calendar_dates_v" USING btree ("version_date");
  CREATE INDEX "_calendar_dates_v_version_version_place_idx" ON "_calendar_dates_v" USING btree ("version_place_id");
  CREATE INDEX "_calendar_dates_v_version_version_review_submitted_by_idx" ON "_calendar_dates_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_calendar_dates_v_version_version_updated_at_idx" ON "_calendar_dates_v" USING btree ("version_updated_at");
  CREATE INDEX "_calendar_dates_v_version_version_created_at_idx" ON "_calendar_dates_v" USING btree ("version_created_at");
  CREATE INDEX "_calendar_dates_v_version_version_deleted_at_idx" ON "_calendar_dates_v" USING btree ("version_deleted_at");
  CREATE INDEX "_calendar_dates_v_version_version__status_idx" ON "_calendar_dates_v" USING btree ("version__status");
  CREATE INDEX "_calendar_dates_v_created_at_idx" ON "_calendar_dates_v" USING btree ("created_at");
  CREATE INDEX "_calendar_dates_v_updated_at_idx" ON "_calendar_dates_v" USING btree ("updated_at");
  CREATE INDEX "_calendar_dates_v_snapshot_idx" ON "_calendar_dates_v" USING btree ("snapshot");
  CREATE INDEX "_calendar_dates_v_published_locale_idx" ON "_calendar_dates_v" USING btree ("published_locale");
  CREATE INDEX "_calendar_dates_v_latest_idx" ON "_calendar_dates_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_calendar_dates_v_locales_locale_parent_id_unique" ON "_calendar_dates_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_calendar_dates_v_locales_parent_id_idx" ON "_calendar_dates_v_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_village_calendar_order_idx" ON "pages_blocks_village_calendar" USING btree ("_order");
  CREATE INDEX "pages_blocks_village_calendar_parent_id_idx" ON "pages_blocks_village_calendar" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_village_calendar_path_idx" ON "pages_blocks_village_calendar" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_village_calendar_locales_locale_parent_id_uniqu" ON "pages_blocks_village_calendar_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_village_calendar_locales_parent_id_idx" ON "pages_blocks_village_calendar_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_village_calendar_order_idx" ON "_pages_v_blocks_village_calendar" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_village_calendar_parent_id_idx" ON "_pages_v_blocks_village_calendar" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_village_calendar_path_idx" ON "_pages_v_blocks_village_calendar" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_village_calendar_locales_locale_parent_id_un" ON "_pages_v_blocks_village_calendar_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_village_calendar_locales_parent_id_idx" ON "_pages_v_blocks_village_calendar_locales" USING btree ("_parent_id");
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_calendar_dates_fk" FOREIGN KEY ("calendar_dates_id") REFERENCES "public"."calendar_dates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_calendar_dates_fk" FOREIGN KEY ("calendar_dates_id") REFERENCES "public"."calendar_dates"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "announcements_calendar_date_idx" ON "announcements" USING btree ("calendar_date");
  CREATE INDEX "_announcements_v_version_version_calendar_date_idx" ON "_announcements_v" USING btree ("version_calendar_date");
  CREATE INDEX "content_index_rels_calendar_dates_id_idx" ON "content_index_rels" USING btree ("calendar_dates_id");
  CREATE INDEX "payload_locked_documents_rels_calendar_dates_id_idx" ON "payload_locked_documents_rels" USING btree ("calendar_dates_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  -- Rows that use the new 'calendar-dates' values must go before those values are removed.
  DELETE FROM "content_index" WHERE "content_type" = 'calendar-dates';
  DELETE FROM "users_permissions" WHERE "module" = 'calendar-dates';
  DELETE FROM "permission_presets_permissions" WHERE "module" = 'calendar-dates';
  UPDATE "audit_log" SET "module" = NULL WHERE "module" = 'calendar-dates';
   ALTER TABLE "calendar_dates_weekdays" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "calendar_dates_changes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "calendar_dates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "calendar_dates_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_calendar_dates_v_version_weekdays" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_calendar_dates_v_version_changes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_calendar_dates_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_calendar_dates_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_village_calendar" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_village_calendar_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_village_calendar" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_village_calendar_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "calendar_dates_weekdays" CASCADE;
  DROP TABLE "calendar_dates_changes" CASCADE;
  DROP TABLE "calendar_dates" CASCADE;
  DROP TABLE "calendar_dates_locales" CASCADE;
  DROP TABLE "_calendar_dates_v_version_weekdays" CASCADE;
  DROP TABLE "_calendar_dates_v_version_changes" CASCADE;
  DROP TABLE "_calendar_dates_v" CASCADE;
  DROP TABLE "_calendar_dates_v_locales" CASCADE;
  DROP TABLE "pages_blocks_village_calendar" CASCADE;
  DROP TABLE "pages_blocks_village_calendar_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_village_calendar" CASCADE;
  DROP TABLE "_pages_v_blocks_village_calendar_locales" CASCADE;
  ALTER TABLE "content_index_rels" DROP CONSTRAINT IF EXISTS "content_index_rels_calendar_dates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_calendar_dates_fk";
  
  ALTER TABLE "content_index" ALTER COLUMN "content_type" SET DATA TYPE text;
  DROP TYPE "public"."enum_content_index_content_type";
  CREATE TYPE "public"."enum_content_index_content_type" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'important-contacts', 'development-projects', 'meetings', 'announcements');
  ALTER TABLE "content_index" ALTER COLUMN "content_type" SET DATA TYPE "public"."enum_content_index_content_type" USING "content_type"::"public"."enum_content_index_content_type";
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions_module";
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'important-contacts', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements', 'pages', 'village-profile');
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_users_permissions_module" USING "module"::"public"."enum_users_permissions_module";
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_permission_presets_permissions_module";
  CREATE TYPE "public"."enum_permission_presets_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'important-contacts', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements', 'pages', 'village-profile');
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_permission_presets_permissions_module" USING "module"::"public"."enum_permission_presets_permissions_module";
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_module";
  CREATE TYPE "public"."enum_audit_log_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'important-contacts', 'media', 'accounts', 'residents', 'auth', 'exports', 'feedback', 'project-suggestions', 'complaints', 'suggestions', 'development-projects', 'finance', 'meetings', 'announcements');
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE "public"."enum_audit_log_module" USING "module"::"public"."enum_audit_log_module";
  DROP INDEX IF EXISTS "announcements_calendar_date_idx";
  DROP INDEX IF EXISTS "_announcements_v_version_version_calendar_date_idx";
  DROP INDEX IF EXISTS "content_index_rels_calendar_dates_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_calendar_dates_id_idx";
  ALTER TABLE "announcements" DROP COLUMN "calendar_date";
  ALTER TABLE "announcements" DROP COLUMN "calendar_end_date";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_calendar_date";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_calendar_end_date";
  ALTER TABLE "content_index_rels" DROP COLUMN "calendar_dates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "calendar_dates_id";
  DROP TYPE "public"."enum_calendar_dates_weekdays";
  DROP TYPE "public"."enum_calendar_dates_changes_action";
  DROP TYPE "public"."enum_calendar_dates_repeat";
  DROP TYPE "public"."enum_calendar_dates_kind";
  DROP TYPE "public"."enum_calendar_dates_date_status";
  DROP TYPE "public"."enum_calendar_dates_review_status";
  DROP TYPE "public"."enum_calendar_dates_status";
  DROP TYPE "public"."enum__calendar_dates_v_version_weekdays";
  DROP TYPE "public"."enum__calendar_dates_v_version_changes_action";
  DROP TYPE "public"."enum__calendar_dates_v_version_repeat";
  DROP TYPE "public"."enum__calendar_dates_v_version_kind";
  DROP TYPE "public"."enum__calendar_dates_v_version_review_status";
  DROP TYPE "public"."enum__calendar_dates_v_version_status";
  DROP TYPE "public"."enum__calendar_dates_v_published_locale";
  DROP TYPE "public"."enum_pages_blocks_village_calendar_variant";
  DROP TYPE "public"."enum__pages_v_blocks_village_calendar_variant";`)
}
