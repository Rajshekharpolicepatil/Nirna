import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_important_contacts_category" AS ENUM('emergency', 'health', 'panchayat', 'power-water', 'education', 'farming', 'transport', 'other');
  CREATE TYPE "public"."enum_important_contacts_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_important_contacts_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__important_contacts_v_version_category" AS ENUM('emergency', 'health', 'panchayat', 'power-water', 'education', 'farming', 'transport', 'other');
  CREATE TYPE "public"."enum__important_contacts_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__important_contacts_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__important_contacts_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_pages_blocks_important_contacts_variant" AS ENUM('page', 'home');
  CREATE TYPE "public"."enum__pages_v_blocks_important_contacts_variant" AS ENUM('page', 'home');
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'important-contacts' BEFORE 'media';
  ALTER TYPE "public"."enum_content_index_content_type" ADD VALUE 'important-contacts' BEFORE 'development-projects';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'important-contacts' BEFORE 'feedback';
  ALTER TYPE "public"."enum_permission_presets_permissions_module" ADD VALUE 'important-contacts' BEFORE 'feedback';
  CREATE TABLE "important_contacts_phones" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"whatsapp" boolean DEFAULT false
  );
  
  CREATE TABLE "important_contacts_phones_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "important_contacts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category" "enum_important_contacts_category" DEFAULT 'other',
  	"number_checked" boolean DEFAULT false,
  	"last_checked" timestamp(3) with time zone,
  	"order" numeric DEFAULT 10,
  	"review_status" "enum_important_contacts_review_status" DEFAULT 'none',
  	"review_request_note" varchar,
  	"review_submitted_by_id" integer,
  	"review_submitted_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_important_contacts_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "important_contacts_locales" (
  	"role" varchar,
  	"person_name" varchar,
  	"about" varchar,
  	"area" varchar,
  	"hours" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_important_contacts_phones_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"whatsapp" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_important_contacts_phones_v_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_important_contacts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_category" "enum__important_contacts_v_version_category" DEFAULT 'other',
  	"version_number_checked" boolean DEFAULT false,
  	"version_last_checked" timestamp(3) with time zone,
  	"version_order" numeric DEFAULT 10,
  	"version_review_status" "enum__important_contacts_v_version_review_status" DEFAULT 'none',
  	"version_review_request_note" varchar,
  	"version_review_submitted_by_id" integer,
  	"version_review_submitted_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__important_contacts_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__important_contacts_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_important_contacts_v_locales" (
  	"version_role" varchar,
  	"version_person_name" varchar,
  	"version_about" varchar,
  	"version_area" varchar,
  	"version_hours" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pages_blocks_important_contacts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"variant" "enum_pages_blocks_important_contacts_variant" DEFAULT 'page',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_important_contacts_locales" (
  	"heading" varchar,
  	"button_label" varchar,
  	"text" varchar,
  	"labels_search_placeholder" varchar,
  	"labels_all_label" varchar,
  	"labels_call_label" varchar,
  	"labels_copy_label" varchar,
  	"labels_copied_label" varchar,
  	"labels_whatsapp_label" varchar,
  	"labels_checked_on_label" varchar,
  	"labels_no_results_text" varchar,
  	"labels_empty_text" varchar,
  	"groups_emergency" varchar,
  	"groups_health" varchar,
  	"groups_panchayat" varchar,
  	"groups_power_water" varchar,
  	"groups_education" varchar,
  	"groups_farming" varchar,
  	"groups_transport" varchar,
  	"groups_other" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_important_contacts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"variant" "enum__pages_v_blocks_important_contacts_variant" DEFAULT 'page',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_important_contacts_locales" (
  	"heading" varchar,
  	"button_label" varchar,
  	"text" varchar,
  	"labels_search_placeholder" varchar,
  	"labels_all_label" varchar,
  	"labels_call_label" varchar,
  	"labels_copy_label" varchar,
  	"labels_copied_label" varchar,
  	"labels_whatsapp_label" varchar,
  	"labels_checked_on_label" varchar,
  	"labels_no_results_text" varchar,
  	"labels_empty_text" varchar,
  	"groups_emergency" varchar,
  	"groups_health" varchar,
  	"groups_panchayat" varchar,
  	"groups_power_water" varchar,
  	"groups_education" varchar,
  	"groups_farming" varchar,
  	"groups_transport" varchar,
  	"groups_other" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "content_index_rels" ADD COLUMN "important_contacts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "important_contacts_id" integer;
  ALTER TABLE "important_contacts_phones" ADD CONSTRAINT "important_contacts_phones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "important_contacts_phones_locales" ADD CONSTRAINT "important_contacts_phones_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."important_contacts_phones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "important_contacts" ADD CONSTRAINT "important_contacts_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "important_contacts_locales" ADD CONSTRAINT "important_contacts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_important_contacts_phones_v" ADD CONSTRAINT "_important_contacts_phones_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_important_contacts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_important_contacts_phones_v_locales" ADD CONSTRAINT "_important_contacts_phones_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_important_contacts_phones_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_important_contacts_v" ADD CONSTRAINT "_important_contacts_v_parent_id_important_contacts_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."important_contacts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_important_contacts_v" ADD CONSTRAINT "_important_contacts_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_important_contacts_v_locales" ADD CONSTRAINT "_important_contacts_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_important_contacts_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_important_contacts" ADD CONSTRAINT "pages_blocks_important_contacts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_important_contacts_locales" ADD CONSTRAINT "pages_blocks_important_contacts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_important_contacts" ADD CONSTRAINT "_pages_v_blocks_important_contacts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_important_contacts_locales" ADD CONSTRAINT "_pages_v_blocks_important_contacts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "important_contacts_phones_order_idx" ON "important_contacts_phones" USING btree ("_order");
  CREATE INDEX "important_contacts_phones_parent_id_idx" ON "important_contacts_phones" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "important_contacts_phones_locales_locale_parent_id_unique" ON "important_contacts_phones_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "important_contacts_phones_locales_parent_id_idx" ON "important_contacts_phones_locales" USING btree ("_parent_id");
  CREATE INDEX "important_contacts_review_submitted_by_idx" ON "important_contacts" USING btree ("review_submitted_by_id");
  CREATE INDEX "important_contacts_updated_at_idx" ON "important_contacts" USING btree ("updated_at");
  CREATE INDEX "important_contacts_created_at_idx" ON "important_contacts" USING btree ("created_at");
  CREATE INDEX "important_contacts_deleted_at_idx" ON "important_contacts" USING btree ("deleted_at");
  CREATE INDEX "important_contacts__status_idx" ON "important_contacts" USING btree ("_status");
  CREATE UNIQUE INDEX "important_contacts_locales_locale_parent_id_unique" ON "important_contacts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "important_contacts_locales_parent_id_idx" ON "important_contacts_locales" USING btree ("_parent_id");
  CREATE INDEX "_important_contacts_phones_v_order_idx" ON "_important_contacts_phones_v" USING btree ("_order");
  CREATE INDEX "_important_contacts_phones_v_parent_id_idx" ON "_important_contacts_phones_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_important_contacts_phones_v_locales_locale_parent_id_unique" ON "_important_contacts_phones_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_important_contacts_phones_v_locales_parent_id_idx" ON "_important_contacts_phones_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_important_contacts_v_parent_idx" ON "_important_contacts_v" USING btree ("parent_id");
  CREATE INDEX "_important_contacts_v_version_version_review_submitted_b_idx" ON "_important_contacts_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_important_contacts_v_version_version_updated_at_idx" ON "_important_contacts_v" USING btree ("version_updated_at");
  CREATE INDEX "_important_contacts_v_version_version_created_at_idx" ON "_important_contacts_v" USING btree ("version_created_at");
  CREATE INDEX "_important_contacts_v_version_version_deleted_at_idx" ON "_important_contacts_v" USING btree ("version_deleted_at");
  CREATE INDEX "_important_contacts_v_version_version__status_idx" ON "_important_contacts_v" USING btree ("version__status");
  CREATE INDEX "_important_contacts_v_created_at_idx" ON "_important_contacts_v" USING btree ("created_at");
  CREATE INDEX "_important_contacts_v_updated_at_idx" ON "_important_contacts_v" USING btree ("updated_at");
  CREATE INDEX "_important_contacts_v_snapshot_idx" ON "_important_contacts_v" USING btree ("snapshot");
  CREATE INDEX "_important_contacts_v_published_locale_idx" ON "_important_contacts_v" USING btree ("published_locale");
  CREATE INDEX "_important_contacts_v_latest_idx" ON "_important_contacts_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_important_contacts_v_locales_locale_parent_id_unique" ON "_important_contacts_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_important_contacts_v_locales_parent_id_idx" ON "_important_contacts_v_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_important_contacts_order_idx" ON "pages_blocks_important_contacts" USING btree ("_order");
  CREATE INDEX "pages_blocks_important_contacts_parent_id_idx" ON "pages_blocks_important_contacts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_important_contacts_path_idx" ON "pages_blocks_important_contacts" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_important_contacts_locales_locale_parent_id_uni" ON "pages_blocks_important_contacts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_important_contacts_locales_parent_id_idx" ON "pages_blocks_important_contacts_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_important_contacts_order_idx" ON "_pages_v_blocks_important_contacts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_important_contacts_parent_id_idx" ON "_pages_v_blocks_important_contacts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_important_contacts_path_idx" ON "_pages_v_blocks_important_contacts" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_important_contacts_locales_locale_parent_id_" ON "_pages_v_blocks_important_contacts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_important_contacts_locales_parent_id_idx" ON "_pages_v_blocks_important_contacts_locales" USING btree ("_parent_id");
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_important_contacts_fk" FOREIGN KEY ("important_contacts_id") REFERENCES "public"."important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_important_contacts_fk" FOREIGN KEY ("important_contacts_id") REFERENCES "public"."important_contacts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "content_index_rels_important_contacts_id_idx" ON "content_index_rels" USING btree ("important_contacts_id");
  CREATE INDEX "payload_locked_documents_rels_important_contacts_id_idx" ON "payload_locked_documents_rels" USING btree ("important_contacts_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  -- Rows that use the new 'important-contacts' values must go before those values are removed.
  DELETE FROM "content_index" WHERE "content_type" = 'important-contacts';
  DELETE FROM "users_permissions" WHERE "module" = 'important-contacts';
  DELETE FROM "permission_presets_permissions" WHERE "module" = 'important-contacts';
  UPDATE "audit_log" SET "module" = NULL WHERE "module" = 'important-contacts';
   ALTER TABLE "important_contacts_phones" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "important_contacts_phones_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "important_contacts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "important_contacts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_important_contacts_phones_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_important_contacts_phones_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_important_contacts_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_important_contacts_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_important_contacts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_important_contacts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_important_contacts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_important_contacts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "important_contacts_phones" CASCADE;
  DROP TABLE "important_contacts_phones_locales" CASCADE;
  DROP TABLE "important_contacts" CASCADE;
  DROP TABLE "important_contacts_locales" CASCADE;
  DROP TABLE "_important_contacts_phones_v" CASCADE;
  DROP TABLE "_important_contacts_phones_v_locales" CASCADE;
  DROP TABLE "_important_contacts_v" CASCADE;
  DROP TABLE "_important_contacts_v_locales" CASCADE;
  DROP TABLE "pages_blocks_important_contacts" CASCADE;
  DROP TABLE "pages_blocks_important_contacts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_important_contacts" CASCADE;
  DROP TABLE "_pages_v_blocks_important_contacts_locales" CASCADE;
  ALTER TABLE "content_index_rels" DROP CONSTRAINT IF EXISTS "content_index_rels_important_contacts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_important_contacts_fk";
  
  ALTER TABLE "content_index" ALTER COLUMN "content_type" SET DATA TYPE text;
  DROP TYPE "public"."enum_content_index_content_type";
  CREATE TYPE "public"."enum_content_index_content_type" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'development-projects', 'meetings', 'announcements');
  ALTER TABLE "content_index" ALTER COLUMN "content_type" SET DATA TYPE "public"."enum_content_index_content_type" USING "content_type"::"public"."enum_content_index_content_type";
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions_module";
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements', 'pages', 'village-profile');
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_users_permissions_module" USING "module"::"public"."enum_users_permissions_module";
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_permission_presets_permissions_module";
  CREATE TYPE "public"."enum_permission_presets_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements', 'pages', 'village-profile');
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_permission_presets_permissions_module" USING "module"::"public"."enum_permission_presets_permissions_module";
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_module";
  CREATE TYPE "public"."enum_audit_log_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'media', 'accounts', 'residents', 'auth', 'exports', 'feedback', 'project-suggestions', 'complaints', 'suggestions', 'development-projects', 'finance', 'meetings', 'announcements');
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE "public"."enum_audit_log_module" USING "module"::"public"."enum_audit_log_module";
  DROP INDEX IF EXISTS "content_index_rels_important_contacts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_important_contacts_id_idx";
  ALTER TABLE "content_index_rels" DROP COLUMN "important_contacts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "important_contacts_id";
  DROP TYPE "public"."enum_important_contacts_category";
  DROP TYPE "public"."enum_important_contacts_review_status";
  DROP TYPE "public"."enum_important_contacts_status";
  DROP TYPE "public"."enum__important_contacts_v_version_category";
  DROP TYPE "public"."enum__important_contacts_v_version_review_status";
  DROP TYPE "public"."enum__important_contacts_v_version_status";
  DROP TYPE "public"."enum__important_contacts_v_published_locale";
  DROP TYPE "public"."enum_pages_blocks_important_contacts_variant";
  DROP TYPE "public"."enum__pages_v_blocks_important_contacts_variant";`)
}
