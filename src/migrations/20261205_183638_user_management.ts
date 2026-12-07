import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { userManagementDataUp } from './data/userManagement'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  -- News (Stage U3): its editorial status gets its own type; Payload's drafts flag needs the old names.
  ALTER TYPE "public"."enum_news_status" RENAME TO "enum_news_editorial_status";
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" DROP DEFAULT;
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" SET DATA TYPE "public"."enum_news_editorial_status" USING "version_status"::text::"public"."enum_news_editorial_status";
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" SET DEFAULT 'draft';
  DROP TYPE "public"."enum__news_v_version_status";
  CREATE TYPE "public"."enum_news_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__news_v_version_status" AS ENUM('draft', 'published');

   CREATE TYPE "public"."enum_places_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__places_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_facilities_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__facilities_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_map_locations_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__map_locations_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_news_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__news_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__news_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_events_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__events_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_development_projects_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__development_projects_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_meetings_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__meetings_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_announcements_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum__announcements_v_version_review_status" AS ENUM('none', 'pending', 'changes-requested');
  CREATE TYPE "public"."enum_content_index_content_type" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'development-projects', 'meetings', 'announcements');
  CREATE TYPE "public"."enum_content_index_state" AS ENUM('pending', 'changes-requested', 'draft', 'published', 'trashed');
  CREATE TYPE "public"."enum_users_permissions_view_scope" AS ENUM('all', 'assigned', 'selected', 'department');
  CREATE TYPE "public"."enum_users_permissions_modify_scope" AS ENUM('all', 'assigned', 'selected', 'department');
  CREATE TYPE "public"."enum_permission_presets_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements');
  CREATE TYPE "public"."enum_permission_presets_permissions_view_scope" AS ENUM('all', 'assigned', 'selected', 'department');
  CREATE TYPE "public"."enum_permission_presets_permissions_modify_scope" AS ENUM('all', 'assigned', 'selected', 'department');
  CREATE TYPE "public"."enum_permission_presets_role" AS ENUM('super-admin', 'staff', 'reporter');
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.trashed' BEFORE 'media.uploaded';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.restored' BEFORE 'media.uploaded';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'content.submitted' BEFORE 'media.uploaded';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'content.changes_requested' BEFORE 'media.uploaded';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.preset_applied' BEFORE 'account.status_changed';
  ALTER TYPE "public"."enum_notifications_category" ADD VALUE 'content';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'content-index' BEFORE 'users';
  CREATE TABLE "content_index" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"content_type" "enum_content_index_content_type",
  	"key" varchar,
  	"state" "enum_content_index_state",
  	"state_order" numeric,
  	"is_live" boolean,
  	"review_note" varchar,
  	"submitted_by_id" integer,
  	"last_changed_by_id" integer,
  	"last_changed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "content_index_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"news_id" integer,
  	"events_id" integer,
  	"places_id" integer,
  	"facilities_id" integer,
  	"map_locations_id" integer,
  	"development_projects_id" integer,
  	"meetings_id" integer,
  	"announcements_id" integer
  );
  
  CREATE TABLE "users_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"news_id" integer,
  	"events_id" integer,
  	"places_id" integer,
  	"facilities_id" integer,
  	"map_locations_id" integer,
  	"resident_submissions_id" integer,
  	"development_projects_id" integer,
  	"meetings_id" integer,
  	"announcements_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "permission_presets_permissions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"module" "enum_permission_presets_permissions_module",
  	"view" boolean DEFAULT false,
  	"create" boolean DEFAULT false,
  	"edit" boolean DEFAULT false,
  	"publish" boolean DEFAULT false,
  	"delete" boolean DEFAULT false,
  	"view_scope" "enum_permission_presets_permissions_view_scope" DEFAULT 'all',
  	"modify_scope" "enum_permission_presets_permissions_modify_scope" DEFAULT 'all'
  );
  
  CREATE TABLE "permission_presets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"role" "enum_permission_presets_role" DEFAULT 'staff' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "news" ALTER COLUMN "news_origin" DROP NOT NULL;
  ALTER TABLE "news" ALTER COLUMN "slug" DROP NOT NULL;
  ALTER TABLE "news" ALTER COLUMN "status" DROP NOT NULL;
  ALTER TABLE "news" ALTER COLUMN "category" DROP NOT NULL;
  ALTER TABLE "news" ALTER COLUMN "coverage_location" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_news_origin" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_slug" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_coverage_location" DROP NOT NULL;
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active';
  ALTER TABLE "places" ADD COLUMN "review_status" "enum_places_review_status" DEFAULT 'none';
  ALTER TABLE "places" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "places" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "places" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "places" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_places_v" ADD COLUMN "version_review_status" "enum__places_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_places_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_places_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_places_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_places_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "facilities" ADD COLUMN "review_status" "enum_facilities_review_status" DEFAULT 'none';
  ALTER TABLE "facilities" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "facilities" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "facilities" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "facilities" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_review_status" "enum__facilities_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_facilities_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "map_locations" ADD COLUMN "review_status" "enum_map_locations_review_status" DEFAULT 'none';
  ALTER TABLE "map_locations" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "map_locations" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "map_locations" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "map_locations" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_map_locations_v" ADD COLUMN "version_review_status" "enum__map_locations_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_map_locations_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_map_locations_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_map_locations_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_map_locations_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "review_status" "enum_news_review_status" DEFAULT 'none';
  ALTER TABLE "news" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "news" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "news" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "_status" "enum_news_status" DEFAULT 'draft';
  ALTER TABLE "_news_v" ADD COLUMN "version_review_status" "enum__news_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_news_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version__status" "enum__news_v_version_status" DEFAULT 'draft';
  ALTER TABLE "_news_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_news_v" ADD COLUMN "published_locale" "enum__news_v_published_locale";
  ALTER TABLE "_news_v" ADD COLUMN "latest" boolean;
  ALTER TABLE "events" ADD COLUMN "review_status" "enum_events_review_status" DEFAULT 'none';
  ALTER TABLE "events" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "events" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "events" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "events" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_status" "enum__events_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_events_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "development_projects" ADD COLUMN "review_status" "enum_development_projects_review_status" DEFAULT 'none';
  ALTER TABLE "development_projects" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "development_projects" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "development_projects" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "development_projects" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_development_projects_v" ADD COLUMN "version_review_status" "enum__development_projects_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_development_projects_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_development_projects_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_development_projects_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_development_projects_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "documents" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "meetings" ADD COLUMN "review_status" "enum_meetings_review_status" DEFAULT 'none';
  ALTER TABLE "meetings" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "meetings" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "meetings" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "meetings" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_meetings_v" ADD COLUMN "version_review_status" "enum__meetings_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_meetings_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_meetings_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_meetings_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_meetings_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "announcements" ADD COLUMN "review_status" "enum_announcements_review_status" DEFAULT 'none';
  ALTER TABLE "announcements" ADD COLUMN "review_request_note" varchar;
  ALTER TABLE "announcements" ADD COLUMN "review_submitted_by_id" integer;
  ALTER TABLE "announcements" ADD COLUMN "review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "announcements" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_review_status" "enum__announcements_v_version_review_status" DEFAULT 'none';
  ALTER TABLE "_announcements_v" ADD COLUMN "version_review_request_note" varchar;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_review_submitted_by_id" integer;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_review_submitted_at" timestamp(3) with time zone;
  ALTER TABLE "_announcements_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "users_permissions" ADD COLUMN "view_scope" "enum_users_permissions_view_scope" DEFAULT 'all';
  ALTER TABLE "users_permissions" ADD COLUMN "modify_scope" "enum_users_permissions_modify_scope" DEFAULT 'all';
  ALTER TABLE "users" ADD COLUMN "permission_preset_id" integer;
  ALTER TABLE "users" ADD COLUMN "can_reset_passwords" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "content_index_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "permission_presets_id" integer;
  ALTER TABLE "content_index" ADD CONSTRAINT "content_index_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "content_index" ADD CONSTRAINT "content_index_last_changed_by_id_users_id_fk" FOREIGN KEY ("last_changed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."content_index"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_news_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_map_locations_fk" FOREIGN KEY ("map_locations_id") REFERENCES "public"."map_locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_development_projects_fk" FOREIGN KEY ("development_projects_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_meetings_fk" FOREIGN KEY ("meetings_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_index_rels" ADD CONSTRAINT "content_index_rels_announcements_fk" FOREIGN KEY ("announcements_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_news_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_places_fk" FOREIGN KEY ("places_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_facilities_fk" FOREIGN KEY ("facilities_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_map_locations_fk" FOREIGN KEY ("map_locations_id") REFERENCES "public"."map_locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_resident_submissions_fk" FOREIGN KEY ("resident_submissions_id") REFERENCES "public"."resident_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_development_projects_fk" FOREIGN KEY ("development_projects_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_meetings_fk" FOREIGN KEY ("meetings_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_announcements_fk" FOREIGN KEY ("announcements_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "permission_presets_permissions" ADD CONSTRAINT "permission_presets_permissions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."permission_presets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "content_index_content_type_idx" ON "content_index" USING btree ("content_type");
  CREATE UNIQUE INDEX "content_index_key_idx" ON "content_index" USING btree ("key");
  CREATE INDEX "content_index_state_idx" ON "content_index" USING btree ("state");
  CREATE INDEX "content_index_state_order_idx" ON "content_index" USING btree ("state_order");
  CREATE INDEX "content_index_submitted_by_idx" ON "content_index" USING btree ("submitted_by_id");
  CREATE INDEX "content_index_last_changed_by_idx" ON "content_index" USING btree ("last_changed_by_id");
  CREATE INDEX "content_index_last_changed_at_idx" ON "content_index" USING btree ("last_changed_at");
  CREATE INDEX "content_index_updated_at_idx" ON "content_index" USING btree ("updated_at");
  CREATE INDEX "content_index_created_at_idx" ON "content_index" USING btree ("created_at");
  CREATE INDEX "content_index_rels_order_idx" ON "content_index_rels" USING btree ("order");
  CREATE INDEX "content_index_rels_parent_idx" ON "content_index_rels" USING btree ("parent_id");
  CREATE INDEX "content_index_rels_path_idx" ON "content_index_rels" USING btree ("path");
  CREATE INDEX "content_index_rels_news_id_idx" ON "content_index_rels" USING btree ("news_id");
  CREATE INDEX "content_index_rels_events_id_idx" ON "content_index_rels" USING btree ("events_id");
  CREATE INDEX "content_index_rels_places_id_idx" ON "content_index_rels" USING btree ("places_id");
  CREATE INDEX "content_index_rels_facilities_id_idx" ON "content_index_rels" USING btree ("facilities_id");
  CREATE INDEX "content_index_rels_map_locations_id_idx" ON "content_index_rels" USING btree ("map_locations_id");
  CREATE INDEX "content_index_rels_development_projects_id_idx" ON "content_index_rels" USING btree ("development_projects_id");
  CREATE INDEX "content_index_rels_meetings_id_idx" ON "content_index_rels" USING btree ("meetings_id");
  CREATE INDEX "content_index_rels_announcements_id_idx" ON "content_index_rels" USING btree ("announcements_id");
  CREATE INDEX "users_rels_order_idx" ON "users_rels" USING btree ("order");
  CREATE INDEX "users_rels_parent_idx" ON "users_rels" USING btree ("parent_id");
  CREATE INDEX "users_rels_path_idx" ON "users_rels" USING btree ("path");
  CREATE INDEX "users_rels_news_id_idx" ON "users_rels" USING btree ("news_id");
  CREATE INDEX "users_rels_events_id_idx" ON "users_rels" USING btree ("events_id");
  CREATE INDEX "users_rels_places_id_idx" ON "users_rels" USING btree ("places_id");
  CREATE INDEX "users_rels_facilities_id_idx" ON "users_rels" USING btree ("facilities_id");
  CREATE INDEX "users_rels_map_locations_id_idx" ON "users_rels" USING btree ("map_locations_id");
  CREATE INDEX "users_rels_resident_submissions_id_idx" ON "users_rels" USING btree ("resident_submissions_id");
  CREATE INDEX "users_rels_development_projects_id_idx" ON "users_rels" USING btree ("development_projects_id");
  CREATE INDEX "users_rels_meetings_id_idx" ON "users_rels" USING btree ("meetings_id");
  CREATE INDEX "users_rels_announcements_id_idx" ON "users_rels" USING btree ("announcements_id");
  CREATE INDEX "users_rels_users_id_idx" ON "users_rels" USING btree ("users_id");
  CREATE INDEX "permission_presets_permissions_order_idx" ON "permission_presets_permissions" USING btree ("_order");
  CREATE INDEX "permission_presets_permissions_parent_id_idx" ON "permission_presets_permissions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "permission_presets_name_idx" ON "permission_presets" USING btree ("name");
  CREATE INDEX "permission_presets_updated_at_idx" ON "permission_presets" USING btree ("updated_at");
  CREATE INDEX "permission_presets_created_at_idx" ON "permission_presets" USING btree ("created_at");
  ALTER TABLE "places" ADD CONSTRAINT "places_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "map_locations" ADD CONSTRAINT "map_locations_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_map_locations_v" ADD CONSTRAINT "_map_locations_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news" ADD CONSTRAINT "news_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "development_projects" ADD CONSTRAINT "development_projects_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meetings" ADD CONSTRAINT "meetings_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_meetings_v" ADD CONSTRAINT "_meetings_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "announcements" ADD CONSTRAINT "announcements_review_submitted_by_id_users_id_fk" FOREIGN KEY ("review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_announcements_v" ADD CONSTRAINT "_announcements_v_version_review_submitted_by_id_users_id_fk" FOREIGN KEY ("version_review_submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_permission_preset_id_permission_presets_id_fk" FOREIGN KEY ("permission_preset_id") REFERENCES "public"."permission_presets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_index_fk" FOREIGN KEY ("content_index_id") REFERENCES "public"."content_index"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_permission_presets_fk" FOREIGN KEY ("permission_presets_id") REFERENCES "public"."permission_presets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "places_review_submitted_by_idx" ON "places" USING btree ("review_submitted_by_id");
  CREATE INDEX "places_deleted_at_idx" ON "places" USING btree ("deleted_at");
  CREATE INDEX "_places_v_version_version_review_submitted_by_idx" ON "_places_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_places_v_version_version_deleted_at_idx" ON "_places_v" USING btree ("version_deleted_at");
  CREATE INDEX "facilities_review_submitted_by_idx" ON "facilities" USING btree ("review_submitted_by_id");
  CREATE INDEX "facilities_deleted_at_idx" ON "facilities" USING btree ("deleted_at");
  CREATE INDEX "_facilities_v_version_version_review_submitted_by_idx" ON "_facilities_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_facilities_v_version_version_deleted_at_idx" ON "_facilities_v" USING btree ("version_deleted_at");
  CREATE INDEX "map_locations_review_submitted_by_idx" ON "map_locations" USING btree ("review_submitted_by_id");
  CREATE INDEX "map_locations_deleted_at_idx" ON "map_locations" USING btree ("deleted_at");
  CREATE INDEX "_map_locations_v_version_version_review_submitted_by_idx" ON "_map_locations_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_map_locations_v_version_version_deleted_at_idx" ON "_map_locations_v" USING btree ("version_deleted_at");
  CREATE INDEX "news_review_submitted_by_idx" ON "news" USING btree ("review_submitted_by_id");
  CREATE INDEX "news__status_idx" ON "news" USING btree ("_status");
  CREATE INDEX "_news_v_version_version_review_submitted_by_idx" ON "_news_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_news_v_version_version__status_idx" ON "_news_v" USING btree ("version__status");
  CREATE INDEX "_news_v_snapshot_idx" ON "_news_v" USING btree ("snapshot");
  CREATE INDEX "_news_v_published_locale_idx" ON "_news_v" USING btree ("published_locale");
  CREATE INDEX "_news_v_latest_idx" ON "_news_v" USING btree ("latest");
  CREATE INDEX "events_review_submitted_by_idx" ON "events" USING btree ("review_submitted_by_id");
  CREATE INDEX "events_deleted_at_idx" ON "events" USING btree ("deleted_at");
  CREATE INDEX "_events_v_version_version_review_submitted_by_idx" ON "_events_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_events_v_version_version_deleted_at_idx" ON "_events_v" USING btree ("version_deleted_at");
  CREATE INDEX "development_projects_review_submitted_by_idx" ON "development_projects" USING btree ("review_submitted_by_id");
  CREATE INDEX "development_projects_deleted_at_idx" ON "development_projects" USING btree ("deleted_at");
  CREATE INDEX "_development_projects_v_version_version_review_submitted_idx" ON "_development_projects_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_development_projects_v_version_version_deleted_at_idx" ON "_development_projects_v" USING btree ("version_deleted_at");
  CREATE INDEX "documents_deleted_at_idx" ON "documents" USING btree ("deleted_at");
  CREATE INDEX "meetings_review_submitted_by_idx" ON "meetings" USING btree ("review_submitted_by_id");
  CREATE INDEX "meetings_deleted_at_idx" ON "meetings" USING btree ("deleted_at");
  CREATE INDEX "_meetings_v_version_version_review_submitted_by_idx" ON "_meetings_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_meetings_v_version_version_deleted_at_idx" ON "_meetings_v" USING btree ("version_deleted_at");
  CREATE INDEX "announcements_review_submitted_by_idx" ON "announcements" USING btree ("review_submitted_by_id");
  CREATE INDEX "announcements_deleted_at_idx" ON "announcements" USING btree ("deleted_at");
  CREATE INDEX "_announcements_v_version_version_review_submitted_by_idx" ON "_announcements_v" USING btree ("version_review_submitted_by_id");
  CREATE INDEX "_announcements_v_version_version_deleted_at_idx" ON "_announcements_v" USING btree ("version_deleted_at");
  CREATE INDEX "users_permission_preset_idx" ON "users" USING btree ("permission_preset_id");
  CREATE INDEX "payload_locked_documents_rels_content_index_id_idx" ON "payload_locked_documents_rels" USING btree ("content_index_id");
  CREATE INDEX "payload_locked_documents_rels_permission_presets_id_idx" ON "payload_locked_documents_rels" USING btree ("permission_presets_id");`)
  // Data: keep every permission row's access exactly; presets; Content Management views and index.
  await userManagementDataUp({ db, payload, req })
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "content_index" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "content_index_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "users_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "permission_presets_permissions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "permission_presets" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "content_index" CASCADE;
  DROP TABLE "content_index_rels" CASCADE;
  DROP TABLE "users_rels" CASCADE;
  DROP TABLE "permission_presets_permissions" CASCADE;
  DROP TABLE "permission_presets" CASCADE;
  ALTER TABLE "places" DROP CONSTRAINT IF EXISTS "places_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_places_v" DROP CONSTRAINT IF EXISTS "_places_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "facilities" DROP CONSTRAINT IF EXISTS "facilities_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_facilities_v" DROP CONSTRAINT IF EXISTS "_facilities_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "map_locations" DROP CONSTRAINT IF EXISTS "map_locations_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_map_locations_v" DROP CONSTRAINT IF EXISTS "_map_locations_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "news" DROP CONSTRAINT IF EXISTS "news_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT IF EXISTS "_news_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT IF EXISTS "events_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT IF EXISTS "_events_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "development_projects" DROP CONSTRAINT IF EXISTS "development_projects_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_development_projects_v" DROP CONSTRAINT IF EXISTS "_development_projects_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "meetings" DROP CONSTRAINT IF EXISTS "meetings_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_meetings_v" DROP CONSTRAINT IF EXISTS "_meetings_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "announcements" DROP CONSTRAINT IF EXISTS "announcements_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "_announcements_v" DROP CONSTRAINT IF EXISTS "_announcements_v_version_review_submitted_by_id_users_id_fk";
  
  ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_permission_preset_id_permission_presets_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_content_index_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_permission_presets_fk";
  
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE text;
  UPDATE "audit_log" SET "action" = 'account.permissions_changed' WHERE "action" = 'account.preset_applied';
  UPDATE "audit_log" SET "action" = 'record.deleted' WHERE "action" = 'record.trashed';
  UPDATE "audit_log" SET "action" = 'record.edited' WHERE "action" IN ('record.restored', 'content.submitted', 'content.changes_requested');
  DROP TYPE "public"."enum_audit_log_action";
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('article.created', 'article.edited', 'article.published', 'article.unpublished', 'article.deleted', 'article.restored', 'article.purged', 'external.imported', 'external.approved', 'external.rejected', 'source.enabled', 'source.disabled', 'sync.started', 'sync.completed', 'record.created', 'record.edited', 'record.published', 'record.unpublished', 'record.deleted', 'media.uploaded', 'media.edited', 'media.deleted', 'account.created', 'account.invited', 'account.invitation_accepted', 'account.updated', 'account.role_changed', 'account.permissions_changed', 'account.status_changed', 'account.expiry_changed', 'account.deleted', 'account.sessions_revoked', 'resident.registered', 'resident.registration_duplicate', 'resident.verified', 'resident.profile_updated', 'resident.status_changed', 'resident.email_change_requested', 'resident.email_changed', 'resident.deletion_requested', 'resident.deletion_cancelled', 'resident.deletion_approved', 'resident.deletion_rejected', 'auth.login', 'auth.logout', 'auth.login_failed', 'auth.password_reset_requested', 'auth.password_reset_unknown', 'auth.password_changed', 'users.exported', 'submission.created', 'submission.status_changed', 'submission.assigned', 'submission.updated', 'submission.replied', 'submission.info_provided', 'submission.note_added', 'submission.reopened', 'submission.withdrawn', 'submission.rated', 'submission.deleted', 'submission.update_deleted', 'submission.overdue_flagged', 'suggestion.reviewed', 'submission.anonymised', 'notifications.cleaned', 'finance.submitted', 'finance.approved', 'finance.rejected', 'finance.withdrawn', 'meeting.scheduled', 'meeting.notice_published', 'meeting.postponed', 'meeting.cancelled', 'meeting.held', 'meeting.minutes_approved', 'meeting.resolution_added', 'announcement.emergency_issued', 'announcement.notices_sent');
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE "public"."enum_audit_log_action" USING "action"::"public"."enum_audit_log_action";
  ALTER TABLE "notifications" ALTER COLUMN "category" SET DATA TYPE text;
  UPDATE "notifications" SET "category" = 'account' WHERE "category" = 'content';
  ALTER TABLE "notifications" ALTER COLUMN "category" SET DEFAULT 'account'::text;
  DROP TYPE "public"."enum_notifications_category";
  CREATE TYPE "public"."enum_notifications_category" AS ENUM('account', 'complaint', 'feedback', 'project', 'meeting', 'event', 'scheme', 'announcement', 'emergency');
  ALTER TABLE "notifications" ALTER COLUMN "category" SET DEFAULT 'account'::"public"."enum_notifications_category";
  ALTER TABLE "notifications" ALTER COLUMN "category" SET DATA TYPE "public"."enum_notifications_category" USING "category"::"public"."enum_notifications_category";
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE text;
  DELETE FROM "payload_query_presets" WHERE "related_collection" = 'content-index';
  DROP TYPE "public"."enum_payload_query_presets_related_collection";
  CREATE TYPE "public"."enum_payload_query_presets_related_collection" AS ENUM('news', 'resident-submissions', 'development-projects', 'fund-transactions', 'meetings', 'announcements', 'users', 'residents');
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE "public"."enum_payload_query_presets_related_collection" USING "related_collection"::"public"."enum_payload_query_presets_related_collection";
  DROP INDEX "places_review_submitted_by_idx";
  DROP INDEX "places_deleted_at_idx";
  DROP INDEX "_places_v_version_version_review_submitted_by_idx";
  DROP INDEX "_places_v_version_version_deleted_at_idx";
  DROP INDEX "facilities_review_submitted_by_idx";
  DROP INDEX "facilities_deleted_at_idx";
  DROP INDEX "_facilities_v_version_version_review_submitted_by_idx";
  DROP INDEX "_facilities_v_version_version_deleted_at_idx";
  DROP INDEX "map_locations_review_submitted_by_idx";
  DROP INDEX "map_locations_deleted_at_idx";
  DROP INDEX "_map_locations_v_version_version_review_submitted_by_idx";
  DROP INDEX "_map_locations_v_version_version_deleted_at_idx";
  DROP INDEX "news_review_submitted_by_idx";
  DROP INDEX "news__status_idx";
  DROP INDEX "_news_v_version_version_review_submitted_by_idx";
  DROP INDEX "_news_v_version_version__status_idx";
  DROP INDEX "_news_v_snapshot_idx";
  DROP INDEX "_news_v_published_locale_idx";
  DROP INDEX "_news_v_latest_idx";
  DROP INDEX "events_review_submitted_by_idx";
  DROP INDEX "events_deleted_at_idx";
  DROP INDEX "_events_v_version_version_review_submitted_by_idx";
  DROP INDEX "_events_v_version_version_deleted_at_idx";
  DROP INDEX "development_projects_review_submitted_by_idx";
  DROP INDEX "development_projects_deleted_at_idx";
  DROP INDEX "_development_projects_v_version_version_review_submitted_idx";
  DROP INDEX "_development_projects_v_version_version_deleted_at_idx";
  DROP INDEX "documents_deleted_at_idx";
  DROP INDEX "meetings_review_submitted_by_idx";
  DROP INDEX "meetings_deleted_at_idx";
  DROP INDEX "_meetings_v_version_version_review_submitted_by_idx";
  DROP INDEX "_meetings_v_version_version_deleted_at_idx";
  DROP INDEX "announcements_review_submitted_by_idx";
  DROP INDEX "announcements_deleted_at_idx";
  DROP INDEX "_announcements_v_version_version_review_submitted_by_idx";
  DROP INDEX "_announcements_v_version_version_deleted_at_idx";
  DROP INDEX "users_permission_preset_idx";
  DROP INDEX "payload_locked_documents_rels_content_index_id_idx";
  DROP INDEX "payload_locked_documents_rels_permission_presets_id_idx";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'invited';
  ALTER TABLE "places" DROP COLUMN "review_status";
  ALTER TABLE "places" DROP COLUMN "review_request_note";
  ALTER TABLE "places" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "places" DROP COLUMN "review_submitted_at";
  ALTER TABLE "places" DROP COLUMN "deleted_at";
  ALTER TABLE "_places_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_places_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_places_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_places_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_places_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "facilities" DROP COLUMN "review_status";
  ALTER TABLE "facilities" DROP COLUMN "review_request_note";
  ALTER TABLE "facilities" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "facilities" DROP COLUMN "review_submitted_at";
  ALTER TABLE "facilities" DROP COLUMN "deleted_at";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "map_locations" DROP COLUMN "review_status";
  ALTER TABLE "map_locations" DROP COLUMN "review_request_note";
  ALTER TABLE "map_locations" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "map_locations" DROP COLUMN "review_submitted_at";
  ALTER TABLE "map_locations" DROP COLUMN "deleted_at";
  ALTER TABLE "_map_locations_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_map_locations_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_map_locations_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_map_locations_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_map_locations_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "news" DROP COLUMN "review_status";
  ALTER TABLE "news" DROP COLUMN "review_request_note";
  ALTER TABLE "news" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "news" DROP COLUMN "review_submitted_at";
  ALTER TABLE "news" DROP COLUMN "_status";
  ALTER TABLE "_news_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_news_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_news_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_news_v" DROP COLUMN "version__status";
  ALTER TABLE "_news_v" DROP COLUMN "snapshot";
  ALTER TABLE "_news_v" DROP COLUMN "published_locale";
  ALTER TABLE "_news_v" DROP COLUMN "latest";
  ALTER TABLE "events" DROP COLUMN "review_status";
  ALTER TABLE "events" DROP COLUMN "review_request_note";
  ALTER TABLE "events" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "events" DROP COLUMN "review_submitted_at";
  ALTER TABLE "events" DROP COLUMN "deleted_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "development_projects" DROP COLUMN "review_status";
  ALTER TABLE "development_projects" DROP COLUMN "review_request_note";
  ALTER TABLE "development_projects" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "development_projects" DROP COLUMN "review_submitted_at";
  ALTER TABLE "development_projects" DROP COLUMN "deleted_at";
  ALTER TABLE "_development_projects_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_development_projects_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_development_projects_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_development_projects_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_development_projects_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "documents" DROP COLUMN "deleted_at";
  ALTER TABLE "meetings" DROP COLUMN "review_status";
  ALTER TABLE "meetings" DROP COLUMN "review_request_note";
  ALTER TABLE "meetings" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "meetings" DROP COLUMN "review_submitted_at";
  ALTER TABLE "meetings" DROP COLUMN "deleted_at";
  ALTER TABLE "_meetings_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_meetings_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_meetings_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_meetings_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_meetings_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "announcements" DROP COLUMN "review_status";
  ALTER TABLE "announcements" DROP COLUMN "review_request_note";
  ALTER TABLE "announcements" DROP COLUMN "review_submitted_by_id";
  ALTER TABLE "announcements" DROP COLUMN "review_submitted_at";
  ALTER TABLE "announcements" DROP COLUMN "deleted_at";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_review_request_note";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_review_submitted_by_id";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_review_submitted_at";
  ALTER TABLE "_announcements_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "users_permissions" DROP COLUMN "view_scope";
  ALTER TABLE "users_permissions" DROP COLUMN "modify_scope";
  ALTER TABLE "users" DROP COLUMN "permission_preset_id";
  ALTER TABLE "users" DROP COLUMN "can_reset_passwords";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "content_index_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "permission_presets_id";
  DROP TYPE "public"."enum_places_review_status";
  DROP TYPE "public"."enum__places_v_version_review_status";
  DROP TYPE "public"."enum_facilities_review_status";
  DROP TYPE "public"."enum__facilities_v_version_review_status";
  DROP TYPE "public"."enum_map_locations_review_status";
  DROP TYPE "public"."enum__map_locations_v_version_review_status";
  DROP TYPE "public"."enum_news_review_status";
  DROP TYPE "public"."enum__news_v_version_review_status";
  DROP TYPE "public"."enum__news_v_published_locale";
  DROP TYPE "public"."enum_events_review_status";
  DROP TYPE "public"."enum__events_v_version_review_status";
  DROP TYPE "public"."enum_development_projects_review_status";
  DROP TYPE "public"."enum__development_projects_v_version_review_status";
  DROP TYPE "public"."enum_meetings_review_status";
  DROP TYPE "public"."enum__meetings_v_version_review_status";
  DROP TYPE "public"."enum_announcements_review_status";
  DROP TYPE "public"."enum__announcements_v_version_review_status";
  DROP TYPE "public"."enum_content_index_content_type";
  DROP TYPE "public"."enum_content_index_state";
  DROP TYPE "public"."enum_users_permissions_view_scope";
  DROP TYPE "public"."enum_users_permissions_modify_scope";
  DROP TYPE "public"."enum_permission_presets_permissions_module";
  DROP TYPE "public"."enum_permission_presets_permissions_view_scope";
  DROP TYPE "public"."enum_permission_presets_permissions_modify_scope";
  DROP TYPE "public"."enum_permission_presets_role";
  -- News (Stage U3), reversed: drop the drafts types, give the editorial status its old type names.
  DROP TYPE "public"."enum_news_status";
  DROP TYPE "public"."enum__news_v_version_status";
  CREATE TYPE "public"."enum__news_v_version_status" AS ENUM('draft', 'published', 'unpublished', 'pending-review', 'deleted', 'archived');
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" DROP DEFAULT;
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" SET DATA TYPE "public"."enum__news_v_version_status" USING "version_status"::text::"public"."enum__news_v_version_status";
  ALTER TABLE "_news_v" ALTER COLUMN "version_status" SET DEFAULT 'draft';
  ALTER TYPE "public"."enum_news_editorial_status" RENAME TO "enum_news_status";`)
}
