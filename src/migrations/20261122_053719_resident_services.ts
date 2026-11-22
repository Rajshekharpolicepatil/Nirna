import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_complaint_categories_used_for" AS ENUM('complaint', 'feedback');
  CREATE TYPE "public"."enum_resident_submissions_kind" AS ENUM('panchayat_feedback', 'project_suggestion', 'complaint');
  CREATE TYPE "public"."enum_resident_submissions_status" AS ENUM('submitted', 'under_review', 'needs_information', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected', 'withdrawn');
  CREATE TYPE "public"."enum_resident_submissions_issue_type" AS ENUM('suggestion', 'delay', 'quality', 'other');
  CREATE TYPE "public"."enum_resident_submissions_language" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_resident_submissions_rejection_reason" AS ENUM('duplicate', 'abusive', 'not_panchayat', 'other');
  CREATE TYPE "public"."enum_resident_submissions_priority" AS ENUM('low', 'normal', 'high', 'urgent');
  CREATE TYPE "public"."enum_resident_submissions_outcome" AS ENUM('fully', 'partially', 'not');
  CREATE TYPE "public"."enum_submission_updates_type" AS ENUM('reply', 'resident_message', 'internal_note', 'status_change', 'assignment', 'reopen', 'withdrawal', 'rating');
  CREATE TYPE "public"."enum_submission_updates_visibility" AS ENUM('resident', 'internal');
  CREATE TYPE "public"."enum_submission_updates_from_status" AS ENUM('submitted', 'under_review', 'needs_information', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected', 'withdrawn');
  CREATE TYPE "public"."enum_submission_updates_to_status" AS ENUM('submitted', 'under_review', 'needs_information', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected', 'withdrawn');
  CREATE TYPE "public"."enum_submission_updates_kind" AS ENUM('panchayat_feedback', 'project_suggestion', 'complaint');
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.created';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.status_changed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.assigned';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.updated';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.replied';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.info_provided';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.note_added';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.reopened';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.withdrawn';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.rated';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.deleted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.update_deleted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.overdue_flagged';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'suggestion.reviewed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'submission.anonymised';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'notifications.cleaned';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'feedback';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'project-suggestions';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'complaints';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'suggestions';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'feedback';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'project-suggestions';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'complaints';
  ALTER TYPE "public"."enum_users_permissions_scope" ADD VALUE 'department';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'resident-submissions' BEFORE 'users';
  CREATE TABLE "complaint_categories_used_for" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_complaint_categories_used_for",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "resident_submissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"reference" varchar,
  	"kind" "enum_resident_submissions_kind" NOT NULL,
  	"status" "enum_resident_submissions_status" DEFAULT 'submitted' NOT NULL,
  	"resident_id" integer,
  	"title" varchar NOT NULL,
  	"description" varchar NOT NULL,
  	"category_id" integer,
  	"project_name" varchar,
  	"project_place" varchar,
  	"issue_type" "enum_resident_submissions_issue_type",
  	"language" "enum_resident_submissions_language",
  	"rejection_reason" "enum_resident_submissions_rejection_reason",
  	"rejection_note" varchar,
  	"assigned_department_id" integer,
  	"assigned_to_id" integer,
  	"priority" "enum_resident_submissions_priority",
  	"response_due_at" timestamp(3) with time zone,
  	"resolution_due_at" timestamp(3) with time zone,
  	"overdue" boolean DEFAULT false,
  	"reopen_count" numeric DEFAULT 0,
  	"last_response_at" timestamp(3) with time zone,
  	"resolved_at" timestamp(3) with time zone,
  	"closed_at" timestamp(3) with time zone,
  	"anonymised_at" timestamp(3) with time zone,
  	"rating" numeric,
  	"outcome" "enum_resident_submissions_outcome",
  	"rating_comment" varchar,
  	"sender_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "submission_updates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"submission_id" integer NOT NULL,
  	"type" "enum_submission_updates_type" DEFAULT 'internal_note' NOT NULL,
  	"message" varchar,
  	"visibility" "enum_submission_updates_visibility",
  	"from_status" "enum_submission_updates_from_status",
  	"to_status" "enum_submission_updates_to_status",
  	"resident_id" integer,
  	"kind" "enum_submission_updates_kind",
  	"author_user_id" integer,
  	"author_resident_id" integer,
  	"author_label" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "resident_services_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resident_services_texts_locales" (
  	"kinds_panchayat_feedback" varchar,
  	"kinds_project_suggestion" varchar,
  	"kinds_complaint" varchar,
  	"statuses_submitted" varchar,
  	"statuses_under_review" varchar,
  	"statuses_needs_information" varchar,
  	"statuses_assigned" varchar,
  	"statuses_in_progress" varchar,
  	"statuses_being_looked_into" varchar,
  	"statuses_resolved" varchar,
  	"statuses_responded" varchar,
  	"statuses_closed" varchar,
  	"statuses_rejected" varchar,
  	"statuses_withdrawn" varchar,
  	"common_menu_feedback" varchar,
  	"common_menu_projects" varchar,
  	"common_open_service" varchar,
  	"common_category_label" varchar,
  	"common_category_choose" varchar,
  	"common_title_label" varchar,
  	"common_title_help" varchar,
  	"common_description_label" varchar,
  	"common_description_help" varchar,
  	"common_send" varchar,
  	"common_sending" varchar,
  	"common_sent" varchar,
  	"common_send_another" varchar,
  	"common_reference" varchar,
  	"common_submitted_on" varchar,
  	"common_status" varchar,
  	"common_latest_response" varchar,
  	"common_no_response" varchar,
  	"common_view" varchar,
  	"common_empty" varchar,
  	"common_not_translated" varchar,
  	"feedback_heading" varchar,
  	"feedback_intro" varchar,
  	"feedback_form_heading" varchar,
  	"feedback_list_heading" varchar,
  	"feedback_no_categories" varchar,
  	"projects_heading" varchar,
  	"projects_intro" varchar,
  	"projects_form_heading" varchar,
  	"projects_list_heading" varchar,
  	"projects_project_name_label" varchar,
  	"projects_project_name_help" varchar,
  	"projects_project_place_label" varchar,
  	"projects_issue_type_label" varchar,
  	"projects_issue_suggestion" varchar,
  	"projects_issue_delay" varchar,
  	"projects_issue_quality" varchar,
  	"projects_issue_other" varchar,
  	"detail_back_link" varchar,
  	"detail_sent_by" varchar,
  	"detail_panchayat" varchar,
  	"detail_history_heading" varchar,
  	"detail_status_changed" varchar,
  	"detail_reopened" varchar,
  	"detail_withdrawn_entry" varchar,
  	"detail_rated_entry" varchar,
  	"detail_rejected_heading" varchar,
  	"detail_reason_duplicate" varchar,
  	"detail_reason_abusive" varchar,
  	"detail_reason_not_panchayat" varchar,
  	"detail_reason_other" varchar,
  	"detail_provide_info_heading" varchar,
  	"detail_provide_info_intro" varchar,
  	"detail_provide_info_label" varchar,
  	"detail_provide_info_button" varchar,
  	"detail_withdraw_heading" varchar,
  	"detail_withdraw_intro" varchar,
  	"detail_withdraw_reason_label" varchar,
  	"detail_withdraw_button" varchar,
  	"detail_withdraw_confirm" varchar,
  	"messages_text_too_short" varchar,
  	"messages_text_too_long" varchar,
  	"messages_text_formula" varchar,
  	"messages_category_invalid" varchar,
  	"messages_not_allowed" varchar,
  	"messages_info_sent" varchar,
  	"messages_withdrawn" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "resident_services_notices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resident_services_notices_locales" (
  	"notices_received" varchar,
  	"notices_status_changed" varchar,
  	"notices_info_requested" varchar,
  	"notices_replied" varchar,
  	"notices_resolved" varchar,
  	"notices_responded" varchar,
  	"notices_closed" varchar,
  	"notices_rejected" varchar,
  	"notices_reopened" varchar,
  	"notices_open_to_read" varchar,
  	"emails_greeting" varchar,
  	"emails_body" varchar,
  	"emails_button" varchar,
  	"emails_note" varchar,
  	"emails_setting_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "resident_complaints_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resident_complaints_texts_locales" (
  	"complaints_menu" varchar,
  	"complaints_heading" varchar,
  	"complaints_intro" varchar,
  	"complaints_form_heading" varchar,
  	"complaints_list_heading" varchar,
  	"complaints_no_categories" varchar,
  	"rating_heading" varchar,
  	"rating_intro" varchar,
  	"rating_rating_label" varchar,
  	"rating_rating_choose" varchar,
  	"rating_star1" varchar,
  	"rating_star2" varchar,
  	"rating_star3" varchar,
  	"rating_star4" varchar,
  	"rating_star5" varchar,
  	"rating_outcome_label" varchar,
  	"rating_outcome_fully" varchar,
  	"rating_outcome_partially" varchar,
  	"rating_outcome_not" varchar,
  	"rating_comment_label" varchar,
  	"rating_button" varchar,
  	"rating_done" varchar,
  	"rating_yours" varchar,
  	"reopen_heading" varchar,
  	"reopen_intro" varchar,
  	"reopen_reason_label" varchar,
  	"reopen_button" varchar,
  	"reopen_confirm" varchar,
  	"reopen_done" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "resident_history_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "resident_history_texts_locales" (
  	"history_menu" varchar,
  	"history_heading" varchar,
  	"history_intro" varchar,
  	"history_filter_label" varchar,
  	"history_filter_all" varchar,
  	"history_filter_complaints" varchar,
  	"history_filter_feedback" varchar,
  	"history_filter_projects" varchar,
  	"history_pages_label" varchar,
  	"history_previous" varchar,
  	"history_next" varchar,
  	"history_page_of" varchar,
  	"history_empty_filtered" varchar,
  	"history_filter_places" varchar,
  	"history_place_kind" varchar,
  	"history_place_new" varchar,
  	"history_place_in_review" varchar,
  	"history_place_accepted" varchar,
  	"history_place_rejected" varchar,
  	"history_place_note" varchar,
  	"history_recent_heading" varchar,
  	"history_see_all" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "complaint_categories" ADD COLUMN "respond_within_days" numeric;
  ALTER TABLE "complaint_categories" ADD COLUMN "resolve_within_days" numeric;
  ALTER TABLE "content_submissions" ADD COLUMN "resident_id" integer;
  ALTER TABLE "residents" ADD COLUMN "email_updates" boolean DEFAULT true;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "resident_submissions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "submission_updates_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "resident_services_reopen_within_days" numeric DEFAULT 30 NOT NULL;
  ALTER TABLE "site_settings" ADD COLUMN "resident_services_max_reopens" numeric DEFAULT 2 NOT NULL;
  ALTER TABLE "site_settings" ADD COLUMN "resident_services_keep_finished_years" numeric DEFAULT 3 NOT NULL;
  ALTER TABLE "complaint_categories_used_for" ADD CONSTRAINT "complaint_categories_used_for_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."complaint_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resident_submissions" ADD CONSTRAINT "resident_submissions_resident_id_residents_id_fk" FOREIGN KEY ("resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "resident_submissions" ADD CONSTRAINT "resident_submissions_category_id_complaint_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."complaint_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "resident_submissions" ADD CONSTRAINT "resident_submissions_assigned_department_id_departments_id_fk" FOREIGN KEY ("assigned_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "resident_submissions" ADD CONSTRAINT "resident_submissions_assigned_to_id_users_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submission_updates" ADD CONSTRAINT "submission_updates_submission_id_resident_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."resident_submissions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submission_updates" ADD CONSTRAINT "submission_updates_resident_id_residents_id_fk" FOREIGN KEY ("resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submission_updates" ADD CONSTRAINT "submission_updates_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "submission_updates" ADD CONSTRAINT "submission_updates_author_resident_id_residents_id_fk" FOREIGN KEY ("author_resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "resident_services_texts_locales" ADD CONSTRAINT "resident_services_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resident_services_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resident_services_notices_locales" ADD CONSTRAINT "resident_services_notices_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resident_services_notices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resident_complaints_texts_locales" ADD CONSTRAINT "resident_complaints_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resident_complaints_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "resident_history_texts_locales" ADD CONSTRAINT "resident_history_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."resident_history_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "complaint_categories_used_for_order_idx" ON "complaint_categories_used_for" USING btree ("order");
  CREATE INDEX "complaint_categories_used_for_parent_idx" ON "complaint_categories_used_for" USING btree ("parent_id");
  CREATE UNIQUE INDEX "resident_submissions_reference_idx" ON "resident_submissions" USING btree ("reference");
  CREATE INDEX "resident_submissions_kind_idx" ON "resident_submissions" USING btree ("kind");
  CREATE INDEX "resident_submissions_status_idx" ON "resident_submissions" USING btree ("status");
  CREATE INDEX "resident_submissions_resident_idx" ON "resident_submissions" USING btree ("resident_id");
  CREATE INDEX "resident_submissions_category_idx" ON "resident_submissions" USING btree ("category_id");
  CREATE INDEX "resident_submissions_assigned_department_idx" ON "resident_submissions" USING btree ("assigned_department_id");
  CREATE INDEX "resident_submissions_assigned_to_idx" ON "resident_submissions" USING btree ("assigned_to_id");
  CREATE INDEX "resident_submissions_overdue_idx" ON "resident_submissions" USING btree ("overdue");
  CREATE INDEX "resident_submissions_anonymised_at_idx" ON "resident_submissions" USING btree ("anonymised_at");
  CREATE INDEX "resident_submissions_sender_hash_idx" ON "resident_submissions" USING btree ("sender_hash");
  CREATE INDEX "resident_submissions_updated_at_idx" ON "resident_submissions" USING btree ("updated_at");
  CREATE INDEX "resident_submissions_created_at_idx" ON "resident_submissions" USING btree ("created_at");
  CREATE INDEX "submission_updates_submission_idx" ON "submission_updates" USING btree ("submission_id");
  CREATE INDEX "submission_updates_visibility_idx" ON "submission_updates" USING btree ("visibility");
  CREATE INDEX "submission_updates_resident_idx" ON "submission_updates" USING btree ("resident_id");
  CREATE INDEX "submission_updates_kind_idx" ON "submission_updates" USING btree ("kind");
  CREATE INDEX "submission_updates_author_user_idx" ON "submission_updates" USING btree ("author_user_id");
  CREATE INDEX "submission_updates_author_resident_idx" ON "submission_updates" USING btree ("author_resident_id");
  CREATE INDEX "submission_updates_updated_at_idx" ON "submission_updates" USING btree ("updated_at");
  CREATE INDEX "submission_updates_created_at_idx" ON "submission_updates" USING btree ("created_at");
  CREATE UNIQUE INDEX "resident_services_texts_locales_locale_parent_id_unique" ON "resident_services_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "resident_services_texts_locales_parent_id_idx" ON "resident_services_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "resident_services_notices_locales_locale_parent_id_unique" ON "resident_services_notices_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "resident_services_notices_locales_parent_id_idx" ON "resident_services_notices_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "resident_complaints_texts_locales_locale_parent_id_unique" ON "resident_complaints_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "resident_complaints_texts_locales_parent_id_idx" ON "resident_complaints_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "resident_history_texts_locales_locale_parent_id_unique" ON "resident_history_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "resident_history_texts_locales_parent_id_idx" ON "resident_history_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "content_submissions" ADD CONSTRAINT "content_submissions_resident_id_residents_id_fk" FOREIGN KEY ("resident_id") REFERENCES "public"."residents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_resident_submissions_fk" FOREIGN KEY ("resident_submissions_id") REFERENCES "public"."resident_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_submission_updates_fk" FOREIGN KEY ("submission_updates_id") REFERENCES "public"."submission_updates"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "content_submissions_resident_idx" ON "content_submissions" USING btree ("resident_id");
  CREATE INDEX "payload_locked_documents_rels_resident_submissions_id_idx" ON "payload_locked_documents_rels" USING btree ("resident_submissions_id");
  CREATE INDEX "payload_locked_documents_rels_submission_updates_id_idx" ON "payload_locked_documents_rels" USING btree ("submission_updates_id");`)

  // Hand-added (Phase 2): every category that exists before this migration keeps working for
  // complaints ("Used for" is new and required). Only adds rows; touches no existing column.
  await db.execute(sql`
  INSERT INTO "complaint_categories_used_for" ("order", "parent_id", "value")
  SELECT 1, c."id", 'complaint'
  FROM "complaint_categories" c
  WHERE NOT EXISTS (SELECT 1 FROM "complaint_categories_used_for" u WHERE u."parent_id" = c."id");`)
}

/**
 * Rollback: only for a database that has no Phase 2 data yet. Once audit entries or staff
 * permissions use the new values, recreating the old lists fails on purpose (nothing is deleted);
 * recover from the Neon backup branch instead.
 */
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "complaint_categories_used_for" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_submissions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "submission_updates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_services_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_services_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_services_notices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_services_notices_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_complaints_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_complaints_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_history_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "resident_history_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "complaint_categories_used_for" CASCADE;
  DROP TABLE "resident_submissions" CASCADE;
  DROP TABLE "submission_updates" CASCADE;
  DROP TABLE "resident_services_texts" CASCADE;
  DROP TABLE "resident_services_texts_locales" CASCADE;
  DROP TABLE "resident_services_notices" CASCADE;
  DROP TABLE "resident_services_notices_locales" CASCADE;
  DROP TABLE "resident_complaints_texts" CASCADE;
  DROP TABLE "resident_complaints_texts_locales" CASCADE;
  DROP TABLE "resident_history_texts" CASCADE;
  DROP TABLE "resident_history_texts_locales" CASCADE;
  ALTER TABLE "content_submissions" DROP CONSTRAINT IF EXISTS "content_submissions_resident_id_residents_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_resident_submissions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_submission_updates_fk";
  
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_action";
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('article.created', 'article.edited', 'article.published', 'article.unpublished', 'article.deleted', 'article.restored', 'article.purged', 'external.imported', 'external.approved', 'external.rejected', 'source.enabled', 'source.disabled', 'sync.started', 'sync.completed', 'record.created', 'record.edited', 'record.published', 'record.unpublished', 'record.deleted', 'media.uploaded', 'media.edited', 'media.deleted', 'account.created', 'account.invited', 'account.invitation_accepted', 'account.updated', 'account.role_changed', 'account.permissions_changed', 'account.status_changed', 'account.expiry_changed', 'account.deleted', 'account.sessions_revoked', 'resident.registered', 'resident.registration_duplicate', 'resident.verified', 'resident.profile_updated', 'resident.status_changed', 'resident.email_change_requested', 'resident.email_changed', 'resident.deletion_requested', 'resident.deletion_cancelled', 'resident.deletion_approved', 'resident.deletion_rejected', 'auth.login', 'auth.logout', 'auth.login_failed', 'auth.password_reset_requested', 'auth.password_reset_unknown', 'auth.password_changed', 'users.exported');
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE "public"."enum_audit_log_action" USING "action"::"public"."enum_audit_log_action";
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_module";
  CREATE TYPE "public"."enum_audit_log_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'media', 'accounts', 'residents', 'auth', 'exports');
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE "public"."enum_audit_log_module" USING "module"::"public"."enum_audit_log_module";
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions_module";
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations');
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_users_permissions_module" USING "module"::"public"."enum_users_permissions_module";
  ALTER TABLE "users_permissions" ALTER COLUMN "scope" SET DATA TYPE text;
  ALTER TABLE "users_permissions" ALTER COLUMN "scope" SET DEFAULT 'all'::text;
  DROP TYPE "public"."enum_users_permissions_scope";
  CREATE TYPE "public"."enum_users_permissions_scope" AS ENUM('all', 'assigned');
  ALTER TABLE "users_permissions" ALTER COLUMN "scope" SET DEFAULT 'all'::"public"."enum_users_permissions_scope";
  ALTER TABLE "users_permissions" ALTER COLUMN "scope" SET DATA TYPE "public"."enum_users_permissions_scope" USING "scope"::"public"."enum_users_permissions_scope";
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_query_presets_related_collection";
  CREATE TYPE "public"."enum_payload_query_presets_related_collection" AS ENUM('news', 'users', 'residents');
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE "public"."enum_payload_query_presets_related_collection" USING "related_collection"::"public"."enum_payload_query_presets_related_collection";
  DROP INDEX "content_submissions_resident_idx";
  DROP INDEX "payload_locked_documents_rels_resident_submissions_id_idx";
  DROP INDEX "payload_locked_documents_rels_submission_updates_id_idx";
  ALTER TABLE "complaint_categories" DROP COLUMN "respond_within_days";
  ALTER TABLE "complaint_categories" DROP COLUMN "resolve_within_days";
  ALTER TABLE "content_submissions" DROP COLUMN "resident_id";
  ALTER TABLE "residents" DROP COLUMN "email_updates";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "resident_submissions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "submission_updates_id";
  ALTER TABLE "site_settings" DROP COLUMN "resident_services_reopen_within_days";
  ALTER TABLE "site_settings" DROP COLUMN "resident_services_max_reopens";
  ALTER TABLE "site_settings" DROP COLUMN "resident_services_keep_finished_years";
  DROP TYPE "public"."enum_complaint_categories_used_for";
  DROP TYPE "public"."enum_resident_submissions_kind";
  DROP TYPE "public"."enum_resident_submissions_status";
  DROP TYPE "public"."enum_resident_submissions_issue_type";
  DROP TYPE "public"."enum_resident_submissions_language";
  DROP TYPE "public"."enum_resident_submissions_rejection_reason";
  DROP TYPE "public"."enum_resident_submissions_priority";
  DROP TYPE "public"."enum_resident_submissions_outcome";
  DROP TYPE "public"."enum_submission_updates_type";
  DROP TYPE "public"."enum_submission_updates_visibility";
  DROP TYPE "public"."enum_submission_updates_from_status";
  DROP TYPE "public"."enum_submission_updates_to_status";
  DROP TYPE "public"."enum_submission_updates_kind";`)
}
