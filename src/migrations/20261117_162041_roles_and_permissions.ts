import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_audit_log_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'media', 'accounts', 'residents', 'auth', 'exports');
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations');
  CREATE TYPE "public"."enum_users_permissions_scope" AS ENUM('all', 'assigned');
  CREATE TYPE "public"."enum_residents_preferred_language" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_residents_account_status" AS ENUM('pending-verification', 'active', 'suspended', 'deletion-requested', 'deleted');
  CREATE TYPE "public"."enum_residents_deletion_request_decision" AS ENUM('pending', 'approved', 'rejected');
  CREATE TYPE "public"."enum_notifications_category" AS ENUM('account', 'complaint', 'feedback', 'project', 'meeting', 'event', 'scheme', 'announcement', 'emergency');
  CREATE TYPE "public"."enum_notifications_language" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_exports_format" AS ENUM('csv', 'json');
  CREATE TYPE "public"."enum_exports_sort_order" AS ENUM('asc', 'desc');
  CREATE TYPE "public"."enum_exports_locale" AS ENUM('all', 'kn', 'en');
  CREATE TYPE "public"."enum_exports_drafts" AS ENUM('yes', 'no');
  CREATE TYPE "public"."enum_imports_import_mode" AS ENUM('create', 'update', 'upsert');
  CREATE TYPE "public"."enum_imports_status" AS ENUM('pending', 'completed', 'partial', 'failed');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'createCollectionExport', 'createCollectionImport');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'createCollectionExport', 'createCollectionImport');
  CREATE TYPE "public"."enum_payload_query_presets_access_read_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_access_update_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_access_delete_constraint" AS ENUM('everyone', 'onlyMe', 'specificUsers');
  CREATE TYPE "public"."enum_payload_query_presets_related_collection" AS ENUM('news', 'users', 'residents');
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.created';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.edited';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.published';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.unpublished';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'record.deleted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'media.uploaded';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'media.edited';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'media.deleted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.created';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.invited';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.invitation_accepted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.updated';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.role_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.permissions_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.status_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.expiry_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.deleted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'account.sessions_revoked';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.registered';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.registration_duplicate';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.verified';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.profile_updated';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.status_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.email_change_requested';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.email_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.deletion_requested';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.deletion_cancelled';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.deletion_approved';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'resident.deletion_rejected';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.login';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.logout';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.login_failed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.password_reset_requested';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.password_reset_unknown';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'auth.password_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'users.exported';
  ALTER TYPE "public"."enum_audit_log_actor_type" ADD VALUE 'resident' BEFORE 'system';
  CREATE TABLE "map_locations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "_map_locations_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "news_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "_news_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "users_permissions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"module" "enum_users_permissions_module",
  	"scope" "enum_users_permissions_scope" DEFAULT 'all',
  	"view" boolean DEFAULT false,
  	"create" boolean DEFAULT false,
  	"edit" boolean DEFAULT false,
  	"publish" boolean DEFAULT false,
  	"delete" boolean DEFAULT false
  );
  
  CREATE TABLE "residents_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "residents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"mobile" varchar,
  	"ward" varchar,
  	"preferred_language" "enum_residents_preferred_language" DEFAULT 'kn' NOT NULL,
  	"notification_preferences_complaint" boolean DEFAULT true,
  	"notification_preferences_feedback" boolean DEFAULT true,
  	"notification_preferences_project" boolean DEFAULT true,
  	"notification_preferences_meeting" boolean DEFAULT true,
  	"notification_preferences_event" boolean DEFAULT true,
  	"notification_preferences_scheme" boolean DEFAULT true,
  	"notification_preferences_announcement" boolean DEFAULT true,
  	"email_change_new_email" varchar,
  	"email_change_token_hash" varchar,
  	"email_change_expires_at" timestamp(3) with time zone,
  	"account_status" "enum_residents_account_status" DEFAULT 'pending-verification' NOT NULL,
  	"status_change_reason" varchar,
  	"status_change_changed_at" timestamp(3) with time zone,
  	"status_change_changed_by_id" integer,
  	"last_login_at" timestamp(3) with time zone,
  	"deletion_request_requested_at" timestamp(3) with time zone,
  	"deletion_request_reason" varchar,
  	"deletion_request_decision" "enum_residents_deletion_request_decision",
  	"deletion_request_decision_reason" varchar,
  	"deletion_request_decided_at" timestamp(3) with time zone,
  	"deletion_request_decided_by_id" integer,
  	"registration_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"_verified" boolean,
  	"_verificationtoken" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "notifications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"message" varchar,
  	"category" "enum_notifications_category" DEFAULT 'account' NOT NULL,
  	"link" varchar,
  	"language" "enum_notifications_language",
  	"read_at" timestamp(3) with time zone,
  	"recipient_user_id" integer,
  	"recipient_resident_id" integer,
  	"dedupe_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "exports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"format" "enum_exports_format" DEFAULT 'csv' NOT NULL,
  	"limit" numeric,
  	"page" numeric DEFAULT 1,
  	"sort" varchar,
  	"sort_order" "enum_exports_sort_order",
  	"locale" "enum_exports_locale" DEFAULT 'all',
  	"drafts" "enum_exports_drafts" DEFAULT 'yes',
  	"collection_slug" varchar DEFAULT 'users' NOT NULL,
  	"where" jsonb DEFAULT '{}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "exports_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "imports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"collection_slug" varchar NOT NULL,
  	"import_mode" "enum_imports_import_mode",
  	"match_field" varchar DEFAULT 'id',
  	"status" "enum_imports_status" DEFAULT 'pending',
  	"summary_imported" numeric,
  	"summary_updated" numeric,
  	"summary_total" numeric,
  	"summary_issues" numeric,
  	"summary_issue_details" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_query_presets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"is_shared" boolean DEFAULT false,
  	"access_read_constraint" "enum_payload_query_presets_access_read_constraint" DEFAULT 'onlyMe',
  	"access_update_constraint" "enum_payload_query_presets_access_update_constraint" DEFAULT 'onlyMe',
  	"access_delete_constraint" "enum_payload_query_presets_access_delete_constraint" DEFAULT 'onlyMe',
  	"where" jsonb,
  	"columns" jsonb,
  	"group_by" varchar,
  	"related_collection" "enum_payload_query_presets_related_collection" NOT NULL,
  	"is_temp" boolean,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_query_presets_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "account_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "account_texts_locales" (
  	"login_heading" varchar,
  	"login_intro" varchar,
  	"login_email" varchar,
  	"login_password" varchar,
  	"login_submit" varchar,
  	"login_submitting" varchar,
  	"login_forgot_link" varchar,
  	"login_register_prompt" varchar,
  	"login_register_link" varchar,
  	"register_heading" varchar,
  	"register_intro" varchar,
  	"register_name" varchar,
  	"register_email" varchar,
  	"register_mobile" varchar,
  	"register_ward" varchar,
  	"register_password" varchar,
  	"register_confirm_password" varchar,
  	"register_password_help" varchar,
  	"register_optional" varchar,
  	"register_submit" varchar,
  	"register_submitting" varchar,
  	"register_success" varchar,
  	"register_login_prompt" varchar,
  	"register_login_link" varchar,
  	"forgot_heading" varchar,
  	"forgot_intro" varchar,
  	"forgot_email" varchar,
  	"forgot_submit" varchar,
  	"forgot_submitting" varchar,
  	"forgot_success" varchar,
  	"forgot_different_email" varchar,
  	"forgot_back_to_login" varchar,
  	"reset_heading" varchar,
  	"reset_intro" varchar,
  	"reset_password" varchar,
  	"reset_confirm_password" varchar,
  	"reset_submit" varchar,
  	"reset_submitting" varchar,
  	"reset_invalid_link" varchar,
  	"verify_success_heading" varchar,
  	"verify_success_text" varchar,
  	"verify_failed_heading" varchar,
  	"verify_failed_text" varchar,
  	"verify_continue" varchar,
  	"messages_invalid" varchar,
  	"messages_required" varchar,
  	"messages_name_invalid" varchar,
  	"messages_email_invalid" varchar,
  	"messages_mobile_invalid" varchar,
  	"messages_password_too_short" varchar,
  	"messages_password_common" varchar,
  	"messages_password_mismatch" varchar,
  	"messages_login_failed" varchar,
  	"messages_not_verified" varchar,
  	"messages_locked" varchar,
  	"messages_blocked" varchar,
  	"messages_rate_limited" varchar,
  	"messages_retry" varchar,
  	"messages_error" varchar,
  	"email_invitation_subject" varchar,
  	"email_invitation_heading" varchar,
  	"email_invitation_body" varchar,
  	"email_invitation_button" varchar,
  	"email_invitation_note" varchar,
  	"email_verify_subject" varchar,
  	"email_verify_heading" varchar,
  	"email_verify_body" varchar,
  	"email_verify_button" varchar,
  	"email_verify_note" varchar,
  	"email_change_subject" varchar,
  	"email_change_heading" varchar,
  	"email_change_body" varchar,
  	"email_change_button" varchar,
  	"email_change_note" varchar,
  	"email_reset_subject" varchar,
  	"email_reset_heading" varchar,
  	"email_reset_body" varchar,
  	"email_reset_button" varchar,
  	"email_reset_note" varchar,
  	"email_no_account_subject" varchar,
  	"email_no_account_heading" varchar,
  	"email_no_account_body" varchar,
  	"email_no_account_button" varchar,
  	"email_no_account_note" varchar,
  	"email_already_registered_subject" varchar,
  	"email_already_registered_heading" varchar,
  	"email_already_registered_body" varchar,
  	"email_already_registered_button" varchar,
  	"email_already_registered_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "resident_dashboard_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resident_dashboard_texts_locales" (
  	"dashboard_heading" varchar,
  	"dashboard_welcome" varchar,
  	"dashboard_intro" varchar,
  	"dashboard_profile_heading" varchar,
  	"dashboard_email_label" varchar,
  	"dashboard_mobile_label" varchar,
  	"dashboard_ward_label" varchar,
  	"dashboard_not_provided" varchar,
  	"dashboard_logout" varchar,
  	"dashboard_sections_complaints" varchar,
  	"dashboard_sections_feedback" varchar,
  	"dashboard_sections_suggestions" varchar,
  	"dashboard_sections_coming_soon" varchar,
  	"dashboard_sections_notifications_link" varchar,
  	"dashboard_sections_settings_link" varchar,
  	"profile_heading" varchar,
  	"profile_details_heading" varchar,
  	"profile_name" varchar,
  	"profile_mobile" varchar,
  	"profile_ward" varchar,
  	"profile_language" varchar,
  	"profile_language_help" varchar,
  	"profile_save" varchar,
  	"profile_saving" varchar,
  	"profile_saved" varchar,
  	"profile_email_heading" varchar,
  	"profile_current_email" varchar,
  	"profile_new_email" varchar,
  	"profile_email_button" varchar,
  	"profile_email_sent" varchar,
  	"profile_email_pending" varchar,
  	"profile_email_changed" varchar,
  	"profile_email_link_invalid" varchar,
  	"profile_password_heading" varchar,
  	"profile_current_password" varchar,
  	"profile_new_password" varchar,
  	"profile_confirm_password" varchar,
  	"profile_password_button" varchar,
  	"profile_password_changed" varchar,
  	"profile_wrong_password" varchar,
  	"profile_back_to_dashboard" varchar,
  	"notifications_heading" varchar,
  	"notifications_empty" varchar,
  	"notifications_mark_read" varchar,
  	"notifications_unread" varchar,
  	"notifications_emergency" varchar,
  	"notifications_not_translated" varchar,
  	"notifications_preferences_heading" varchar,
  	"notifications_preferences_intro" varchar,
  	"notifications_topic_complaint" varchar,
  	"notifications_topic_feedback" varchar,
  	"notifications_topic_project" varchar,
  	"notifications_topic_meeting" varchar,
  	"notifications_topic_event" varchar,
  	"notifications_topic_scheme" varchar,
  	"notifications_topic_announcement" varchar,
  	"notifications_emergency_always" varchar,
  	"notifications_save_preferences" varchar,
  	"deletion_heading" varchar,
  	"deletion_intro" varchar,
  	"deletion_reason" varchar,
  	"deletion_button" varchar,
  	"deletion_confirm" varchar,
  	"deletion_pending" varchar,
  	"deletion_rejected" varchar,
  	"deletion_cancel" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE text;
  -- Hand-added (data safety): the old "resident" role moved to the separate Residents collection.
  -- Any account still using it keeps its record but loses all access (deactivated reporter).
  UPDATE "users" SET "role" = 'reporter', "account_status" = 'inactive' WHERE "role" = 'resident';
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'reporter'::text;
  DROP TYPE "public"."enum_users_role";
  CREATE TYPE "public"."enum_users_role" AS ENUM('super-admin', 'staff', 'reporter');
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'reporter'::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE "public"."enum_users_role" USING "role"::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE text;
  -- Hand-added (data safety): "inactive" is now called "deactivated".
  UPDATE "users" SET "account_status" = 'deactivated' WHERE "account_status" = 'inactive';
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'invited'::text;
  DROP TYPE "public"."enum_users_account_status";
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('invited', 'active', 'suspended', 'expired', 'deactivated');
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'invited'::"public"."enum_users_account_status";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE "public"."enum_users_account_status" USING "account_status"::"public"."enum_users_account_status";
  DROP INDEX "audit_log_article_id_idx";
  ALTER TABLE "places_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "_places_v_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "facilities_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "_facilities_v_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "events_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "_events_v_rels" ADD COLUMN "users_id" integer;
  ALTER TABLE "audit_log" ADD COLUMN "module" "enum_audit_log_module";
  ALTER TABLE "audit_log" ADD COLUMN "actor_resident_id" integer;
  ALTER TABLE "audit_log" ADD COLUMN "target_collection" varchar;
  ALTER TABLE "audit_log" ADD COLUMN "record_id" numeric;
  ALTER TABLE "audit_log" ADD COLUMN "record_title" varchar;
  ALTER TABLE "audit_log" ADD COLUMN "changes" jsonb;
  ALTER TABLE "audit_log" ADD COLUMN "details" jsonb;
  ALTER TABLE "audit_log" ADD COLUMN "ip_hash" varchar;
  ALTER TABLE "users" ADD COLUMN "status_change_reason" varchar;
  ALTER TABLE "users" ADD COLUMN "status_change_changed_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "status_change_changed_by_id" integer;
  ALTER TABLE "users" ADD COLUMN "last_login_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "access_expires_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "invitation_sent_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "residents_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notifications_id" integer;
  ALTER TABLE "payload_preferences_rels" ADD COLUMN "residents_id" integer;
  ALTER TABLE "map_locations_rels" ADD CONSTRAINT "map_locations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."map_locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "map_locations_rels" ADD CONSTRAINT "map_locations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_map_locations_v_rels" ADD CONSTRAINT "_map_locations_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_map_locations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_map_locations_v_rels" ADD CONSTRAINT "_map_locations_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_rels" ADD CONSTRAINT "news_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_rels" ADD CONSTRAINT "news_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_news_v_rels" ADD CONSTRAINT "_news_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_news_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_news_v_rels" ADD CONSTRAINT "_news_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_permissions" ADD CONSTRAINT "users_permissions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "residents_sessions" ADD CONSTRAINT "residents_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."residents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "residents" ADD CONSTRAINT "residents_status_change_changed_by_id_users_id_fk" FOREIGN KEY ("status_change_changed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "residents" ADD CONSTRAINT "residents_deletion_request_decided_by_id_users_id_fk" FOREIGN KEY ("deletion_request_decided_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_resident_id_residents_id_fk" FOREIGN KEY ("recipient_resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "exports_texts" ADD CONSTRAINT "exports_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."exports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_query_presets_rels" ADD CONSTRAINT "payload_query_presets_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_query_presets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_query_presets_rels" ADD CONSTRAINT "payload_query_presets_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "account_texts_locales" ADD CONSTRAINT "account_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."account_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resident_dashboard_texts_locales" ADD CONSTRAINT "resident_dashboard_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resident_dashboard_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "map_locations_rels_order_idx" ON "map_locations_rels" USING btree ("order");
  CREATE INDEX "map_locations_rels_parent_idx" ON "map_locations_rels" USING btree ("parent_id");
  CREATE INDEX "map_locations_rels_path_idx" ON "map_locations_rels" USING btree ("path");
  CREATE INDEX "map_locations_rels_users_id_idx" ON "map_locations_rels" USING btree ("users_id");
  CREATE INDEX "_map_locations_v_rels_order_idx" ON "_map_locations_v_rels" USING btree ("order");
  CREATE INDEX "_map_locations_v_rels_parent_idx" ON "_map_locations_v_rels" USING btree ("parent_id");
  CREATE INDEX "_map_locations_v_rels_path_idx" ON "_map_locations_v_rels" USING btree ("path");
  CREATE INDEX "_map_locations_v_rels_users_id_idx" ON "_map_locations_v_rels" USING btree ("users_id");
  CREATE INDEX "news_rels_order_idx" ON "news_rels" USING btree ("order");
  CREATE INDEX "news_rels_parent_idx" ON "news_rels" USING btree ("parent_id");
  CREATE INDEX "news_rels_path_idx" ON "news_rels" USING btree ("path");
  CREATE INDEX "news_rels_users_id_idx" ON "news_rels" USING btree ("users_id");
  CREATE INDEX "_news_v_rels_order_idx" ON "_news_v_rels" USING btree ("order");
  CREATE INDEX "_news_v_rels_parent_idx" ON "_news_v_rels" USING btree ("parent_id");
  CREATE INDEX "_news_v_rels_path_idx" ON "_news_v_rels" USING btree ("path");
  CREATE INDEX "_news_v_rels_users_id_idx" ON "_news_v_rels" USING btree ("users_id");
  CREATE INDEX "users_permissions_order_idx" ON "users_permissions" USING btree ("_order");
  CREATE INDEX "users_permissions_parent_id_idx" ON "users_permissions" USING btree ("_parent_id");
  CREATE INDEX "residents_sessions_order_idx" ON "residents_sessions" USING btree ("_order");
  CREATE INDEX "residents_sessions_parent_id_idx" ON "residents_sessions" USING btree ("_parent_id");
  CREATE INDEX "residents_email_change_email_change_token_hash_idx" ON "residents" USING btree ("email_change_token_hash");
  CREATE INDEX "residents_account_status_idx" ON "residents" USING btree ("account_status");
  CREATE INDEX "residents_status_change_status_change_changed_by_idx" ON "residents" USING btree ("status_change_changed_by_id");
  CREATE INDEX "residents_last_login_at_idx" ON "residents" USING btree ("last_login_at");
  CREATE INDEX "residents_deletion_request_deletion_request_decided_by_idx" ON "residents" USING btree ("deletion_request_decided_by_id");
  CREATE INDEX "residents_registration_key_idx" ON "residents" USING btree ("registration_key");
  CREATE INDEX "residents_updated_at_idx" ON "residents" USING btree ("updated_at");
  CREATE INDEX "residents_created_at_idx" ON "residents" USING btree ("created_at");
  CREATE UNIQUE INDEX "residents_email_idx" ON "residents" USING btree ("email");
  CREATE INDEX "notifications_category_idx" ON "notifications" USING btree ("category");
  CREATE INDEX "notifications_read_at_idx" ON "notifications" USING btree ("read_at");
  CREATE INDEX "notifications_recipient_user_idx" ON "notifications" USING btree ("recipient_user_id");
  CREATE INDEX "notifications_recipient_resident_idx" ON "notifications" USING btree ("recipient_resident_id");
  CREATE UNIQUE INDEX "notifications_dedupe_key_idx" ON "notifications" USING btree ("dedupe_key");
  CREATE INDEX "notifications_updated_at_idx" ON "notifications" USING btree ("updated_at");
  CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");
  CREATE INDEX "exports_updated_at_idx" ON "exports" USING btree ("updated_at");
  CREATE INDEX "exports_created_at_idx" ON "exports" USING btree ("created_at");
  CREATE UNIQUE INDEX "exports_filename_idx" ON "exports" USING btree ("filename");
  CREATE INDEX "exports_texts_order_parent" ON "exports_texts" USING btree ("order","parent_id");
  CREATE INDEX "imports_updated_at_idx" ON "imports" USING btree ("updated_at");
  CREATE INDEX "imports_created_at_idx" ON "imports" USING btree ("created_at");
  CREATE UNIQUE INDEX "imports_filename_idx" ON "imports" USING btree ("filename");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_query_presets_updated_at_idx" ON "payload_query_presets" USING btree ("updated_at");
  CREATE INDEX "payload_query_presets_created_at_idx" ON "payload_query_presets" USING btree ("created_at");
  CREATE INDEX "payload_query_presets_rels_order_idx" ON "payload_query_presets_rels" USING btree ("order");
  CREATE INDEX "payload_query_presets_rels_parent_idx" ON "payload_query_presets_rels" USING btree ("parent_id");
  CREATE INDEX "payload_query_presets_rels_path_idx" ON "payload_query_presets_rels" USING btree ("path");
  CREATE INDEX "payload_query_presets_rels_users_id_idx" ON "payload_query_presets_rels" USING btree ("users_id");
  CREATE UNIQUE INDEX "account_texts_locales_locale_parent_id_unique" ON "account_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "account_texts_locales_parent_id_idx" ON "account_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "resident_dashboard_texts_locales_locale_parent_id_unique" ON "resident_dashboard_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "resident_dashboard_texts_locales_parent_id_idx" ON "resident_dashboard_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "places_rels" ADD CONSTRAINT "places_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v_rels" ADD CONSTRAINT "_places_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_rels" ADD CONSTRAINT "facilities_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_rels" ADD CONSTRAINT "_facilities_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_rels" ADD CONSTRAINT "_events_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_resident_id_residents_id_fk" FOREIGN KEY ("actor_resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_status_change_changed_by_id_users_id_fk" FOREIGN KEY ("status_change_changed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_residents_fk" FOREIGN KEY ("residents_id") REFERENCES "public"."residents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notifications_fk" FOREIGN KEY ("notifications_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_residents_fk" FOREIGN KEY ("residents_id") REFERENCES "public"."residents"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "places_rels_users_id_idx" ON "places_rels" USING btree ("users_id");
  CREATE INDEX "_places_v_rels_users_id_idx" ON "_places_v_rels" USING btree ("users_id");
  CREATE INDEX "facilities_rels_users_id_idx" ON "facilities_rels" USING btree ("users_id");
  CREATE INDEX "_facilities_v_rels_users_id_idx" ON "_facilities_v_rels" USING btree ("users_id");
  CREATE INDEX "events_rels_users_id_idx" ON "events_rels" USING btree ("users_id");
  CREATE INDEX "_events_v_rels_users_id_idx" ON "_events_v_rels" USING btree ("users_id");
  CREATE INDEX "audit_log_module_idx" ON "audit_log" USING btree ("module");
  CREATE INDEX "audit_log_actor_resident_idx" ON "audit_log" USING btree ("actor_resident_id");
  CREATE INDEX "audit_log_record_id_idx" ON "audit_log" USING btree ("record_id");
  CREATE INDEX "audit_log_ip_hash_idx" ON "audit_log" USING btree ("ip_hash");
  CREATE INDEX "users_account_status_idx" ON "users" USING btree ("account_status");
  CREATE INDEX "users_status_change_status_change_changed_by_idx" ON "users" USING btree ("status_change_changed_by_id");
  CREATE INDEX "users_last_login_at_idx" ON "users" USING btree ("last_login_at");
  CREATE INDEX "users_access_expires_at_idx" ON "users" USING btree ("access_expires_at");
  CREATE INDEX "payload_locked_documents_rels_residents_id_idx" ON "payload_locked_documents_rels" USING btree ("residents_id");
  CREATE INDEX "payload_locked_documents_rels_notifications_id_idx" ON "payload_locked_documents_rels" USING btree ("notifications_id");
  CREATE INDEX "payload_preferences_rels_residents_id_idx" ON "payload_preferences_rels" USING btree ("residents_id");
  -- Hand-added (no history lost): copy the old News columns into the new general ones.
  UPDATE "audit_log" SET "module" = 'news',
    "record_id" = "article_id",
    "record_title" = "article_title",
    "target_collection" = CASE WHEN "article_id" IS NOT NULL THEN 'news' END
    WHERE "module" IS NULL;
  ALTER TABLE "audit_log" DROP COLUMN "article_id";
  ALTER TABLE "audit_log" DROP COLUMN "article_title";
  -- Resident account area: header sign-in button, Resident services block, dashboard texts (2026-11-19)
   CREATE TYPE "public"."enum_pages_blocks_resident_services_items_icon" AS ENUM('bell', 'alert', 'chat', 'idea', 'calendar', 'megaphone');
  CREATE TYPE "public"."enum__pages_v_blocks_resident_services_items_icon" AS ENUM('bell', 'alert', 'chat', 'idea', 'calendar', 'megaphone');
  CREATE TABLE "pages_blocks_resident_services_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_pages_blocks_resident_services_items_icon" DEFAULT 'bell',
  	"coming_soon" boolean
  );
  
  CREATE TABLE "pages_blocks_resident_services_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_resident_services" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_resident_services_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"register_label" varchar,
  	"sign_in_label" varchar,
  	"account_label" varchar,
  	"coming_soon_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_resident_services_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__pages_v_blocks_resident_services_items_icon" DEFAULT 'bell',
  	"coming_soon" boolean,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_resident_services_items_locales" (
  	"title" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_resident_services" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_resident_services_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"register_label" varchar,
  	"sign_in_label" varchar,
  	"account_label" varchar,
  	"coming_soon_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "header_locales" (
  	"account_sign_in" varchar,
  	"account_register" varchar,
  	"account_my_account" varchar,
  	"account_unread" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "header" ADD COLUMN "account_show" boolean DEFAULT true;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_menu_label" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_overview" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_notifications" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_settings" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_member_since" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_unread_tile" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_language_tile" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_status_tile" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_status_active" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_status_deletion" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_complete_profile" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_complete_profile_link" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_edit_details" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_mark_all_read" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_services_heading" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_coming_soon_badge" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_complaints_text" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_feedback_text" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_suggestions_text" varchar;
  ALTER TABLE "pages_blocks_resident_services_items" ADD CONSTRAINT "pages_blocks_resident_services_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_resident_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_resident_services_items_locales" ADD CONSTRAINT "pages_blocks_resident_services_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_resident_services_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_resident_services" ADD CONSTRAINT "pages_blocks_resident_services_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_resident_services_locales" ADD CONSTRAINT "pages_blocks_resident_services_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_resident_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_resident_services_items" ADD CONSTRAINT "_pages_v_blocks_resident_services_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_resident_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_resident_services_items_locales" ADD CONSTRAINT "_pages_v_blocks_resident_services_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_resident_services_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_resident_services" ADD CONSTRAINT "_pages_v_blocks_resident_services_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_resident_services_locales" ADD CONSTRAINT "_pages_v_blocks_resident_services_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_resident_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_locales" ADD CONSTRAINT "header_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_resident_services_items_order_idx" ON "pages_blocks_resident_services_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_resident_services_items_parent_id_idx" ON "pages_blocks_resident_services_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_resident_services_items_locales_locale_parent_i" ON "pages_blocks_resident_services_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_resident_services_items_locales_parent_id_idx" ON "pages_blocks_resident_services_items_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_resident_services_order_idx" ON "pages_blocks_resident_services" USING btree ("_order");
  CREATE INDEX "pages_blocks_resident_services_parent_id_idx" ON "pages_blocks_resident_services" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_resident_services_path_idx" ON "pages_blocks_resident_services" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_resident_services_locales_locale_parent_id_uniq" ON "pages_blocks_resident_services_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_resident_services_locales_parent_id_idx" ON "pages_blocks_resident_services_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_resident_services_items_order_idx" ON "_pages_v_blocks_resident_services_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_resident_services_items_parent_id_idx" ON "_pages_v_blocks_resident_services_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_resident_services_items_locales_locale_paren" ON "_pages_v_blocks_resident_services_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_resident_services_items_locales_parent_i_idx" ON "_pages_v_blocks_resident_services_items_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_resident_services_order_idx" ON "_pages_v_blocks_resident_services" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_resident_services_parent_id_idx" ON "_pages_v_blocks_resident_services" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_resident_services_path_idx" ON "_pages_v_blocks_resident_services" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_resident_services_locales_locale_parent_id_u" ON "_pages_v_blocks_resident_services_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_resident_services_locales_parent_id_idx" ON "_pages_v_blocks_resident_services_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_locales_locale_parent_id_unique" ON "header_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "header_locales_parent_id_idx" ON "header_locales" USING btree ("_parent_id");
`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_blocks_resident_services_items" CASCADE;
  DROP TABLE "pages_blocks_resident_services_items_locales" CASCADE;
  DROP TABLE "pages_blocks_resident_services" CASCADE;
  DROP TABLE "pages_blocks_resident_services_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_resident_services_items" CASCADE;
  DROP TABLE "_pages_v_blocks_resident_services_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_resident_services" CASCADE;
  DROP TABLE "_pages_v_blocks_resident_services_locales" CASCADE;
  DROP TABLE "header_locales" CASCADE;
  ALTER TABLE "header" DROP COLUMN "account_show";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_menu_label";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_overview";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_notifications";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_settings";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_member_since";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_unread_tile";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_language_tile";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_status_tile";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_status_active";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_status_deletion";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_complete_profile";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_complete_profile_link";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_edit_details";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_mark_all_read";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_services_heading";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_coming_soon_badge";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_complaints_text";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_feedback_text";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_suggestions_text";
  DROP TYPE "public"."enum_pages_blocks_resident_services_items_icon";
  DROP TYPE "public"."enum__pages_v_blocks_resident_services_items_icon";

   ALTER TABLE "map_locations_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_map_locations_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_news_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "users_permissions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "residents_sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "residents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "notifications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "exports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "exports_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_query_presets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_query_presets_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "account_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "account_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_dashboard_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_dashboard_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "map_locations_rels" CASCADE;
  DROP TABLE "_map_locations_v_rels" CASCADE;
  DROP TABLE "news_rels" CASCADE;
  DROP TABLE "_news_v_rels" CASCADE;
  DROP TABLE "users_permissions" CASCADE;
  DROP TABLE "residents_sessions" CASCADE;
  DROP TABLE "residents" CASCADE;
  DROP TABLE "notifications" CASCADE;
  DROP TABLE "exports" CASCADE;
  DROP TABLE "exports_texts" CASCADE;
  DROP TABLE "imports" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_query_presets" CASCADE;
  DROP TABLE "payload_query_presets_rels" CASCADE;
  DROP TABLE "account_texts" CASCADE;
  DROP TABLE "account_texts_locales" CASCADE;
  DROP TABLE "resident_dashboard_texts" CASCADE;
  DROP TABLE "resident_dashboard_texts_locales" CASCADE;
  ALTER TABLE "places_rels" DROP CONSTRAINT "places_rels_users_fk";
  
  ALTER TABLE "_places_v_rels" DROP CONSTRAINT "_places_v_rels_users_fk";
  
  ALTER TABLE "facilities_rels" DROP CONSTRAINT "facilities_rels_users_fk";
  
  ALTER TABLE "_facilities_v_rels" DROP CONSTRAINT "_facilities_v_rels_users_fk";
  
  ALTER TABLE "events_rels" DROP CONSTRAINT "events_rels_users_fk";
  
  ALTER TABLE "_events_v_rels" DROP CONSTRAINT "_events_v_rels_users_fk";
  
  ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_actor_resident_id_residents_id_fk";
  
  ALTER TABLE "users" DROP CONSTRAINT "users_status_change_changed_by_id_users_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_residents_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_notifications_fk";
  
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT "payload_preferences_rels_residents_fk";
  
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_action";
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('article.created', 'article.edited', 'article.published', 'article.unpublished', 'article.deleted', 'article.restored', 'article.purged', 'external.imported', 'external.approved', 'external.rejected', 'source.enabled', 'source.disabled', 'sync.started', 'sync.completed');
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE "public"."enum_audit_log_action" USING "action"::"public"."enum_audit_log_action";
  ALTER TABLE "audit_log" ALTER COLUMN "actor_type" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_actor_type";
  CREATE TYPE "public"."enum_audit_log_actor_type" AS ENUM('user', 'system');
  ALTER TABLE "audit_log" ALTER COLUMN "actor_type" SET DATA TYPE "public"."enum_audit_log_actor_type" USING "actor_type"::"public"."enum_audit_log_actor_type";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'resident'::text;
  DROP TYPE "public"."enum_users_role";
  CREATE TYPE "public"."enum_users_role" AS ENUM('super-admin', 'reporter', 'resident');
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'resident'::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE "public"."enum_users_role" USING "role"::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::text;
  DROP TYPE "public"."enum_users_account_status";
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'inactive');
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::"public"."enum_users_account_status";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE "public"."enum_users_account_status" USING "account_status"::"public"."enum_users_account_status";
  DROP INDEX "places_rels_users_id_idx";
  DROP INDEX "_places_v_rels_users_id_idx";
  DROP INDEX "facilities_rels_users_id_idx";
  DROP INDEX "_facilities_v_rels_users_id_idx";
  DROP INDEX "events_rels_users_id_idx";
  DROP INDEX "_events_v_rels_users_id_idx";
  DROP INDEX "audit_log_module_idx";
  DROP INDEX "audit_log_actor_resident_idx";
  DROP INDEX "audit_log_record_id_idx";
  DROP INDEX "audit_log_ip_hash_idx";
  DROP INDEX "users_account_status_idx";
  DROP INDEX "users_status_change_status_change_changed_by_idx";
  DROP INDEX "users_last_login_at_idx";
  DROP INDEX "users_access_expires_at_idx";
  DROP INDEX "payload_locked_documents_rels_residents_id_idx";
  DROP INDEX "payload_locked_documents_rels_notifications_id_idx";
  DROP INDEX "payload_preferences_rels_residents_id_idx";
  ALTER TABLE "audit_log" ADD COLUMN "article_id" numeric;
  ALTER TABLE "audit_log" ADD COLUMN "article_title" varchar;
  CREATE INDEX "audit_log_article_id_idx" ON "audit_log" USING btree ("article_id");
  ALTER TABLE "places_rels" DROP COLUMN "users_id";
  ALTER TABLE "_places_v_rels" DROP COLUMN "users_id";
  ALTER TABLE "facilities_rels" DROP COLUMN "users_id";
  ALTER TABLE "_facilities_v_rels" DROP COLUMN "users_id";
  ALTER TABLE "events_rels" DROP COLUMN "users_id";
  ALTER TABLE "_events_v_rels" DROP COLUMN "users_id";
  ALTER TABLE "audit_log" DROP COLUMN "module";
  ALTER TABLE "audit_log" DROP COLUMN "actor_resident_id";
  ALTER TABLE "audit_log" DROP COLUMN "target_collection";
  ALTER TABLE "audit_log" DROP COLUMN "record_id";
  ALTER TABLE "audit_log" DROP COLUMN "record_title";
  ALTER TABLE "audit_log" DROP COLUMN "changes";
  ALTER TABLE "audit_log" DROP COLUMN "details";
  ALTER TABLE "audit_log" DROP COLUMN "ip_hash";
  ALTER TABLE "users" DROP COLUMN "status_change_reason";
  ALTER TABLE "users" DROP COLUMN "status_change_changed_at";
  ALTER TABLE "users" DROP COLUMN "status_change_changed_by_id";
  ALTER TABLE "users" DROP COLUMN "last_login_at";
  ALTER TABLE "users" DROP COLUMN "access_expires_at";
  ALTER TABLE "users" DROP COLUMN "invitation_sent_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "residents_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notifications_id";
  ALTER TABLE "payload_preferences_rels" DROP COLUMN "residents_id";
  DROP TYPE "public"."enum_audit_log_module";
  DROP TYPE "public"."enum_users_permissions_module";
  DROP TYPE "public"."enum_users_permissions_scope";
  DROP TYPE "public"."enum_residents_preferred_language";
  DROP TYPE "public"."enum_residents_account_status";
  DROP TYPE "public"."enum_residents_deletion_request_decision";
  DROP TYPE "public"."enum_notifications_category";
  DROP TYPE "public"."enum_notifications_language";
  DROP TYPE "public"."enum_exports_format";
  DROP TYPE "public"."enum_exports_sort_order";
  DROP TYPE "public"."enum_exports_locale";
  DROP TYPE "public"."enum_exports_drafts";
  DROP TYPE "public"."enum_imports_import_mode";
  DROP TYPE "public"."enum_imports_status";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_payload_query_presets_access_read_constraint";
  DROP TYPE "public"."enum_payload_query_presets_access_update_constraint";
  DROP TYPE "public"."enum_payload_query_presets_access_delete_constraint";
  DROP TYPE "public"."enum_payload_query_presets_related_collection";`)
}
