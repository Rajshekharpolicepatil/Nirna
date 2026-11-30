import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_development_projects_category" AS ENUM('roads', 'water', 'sanitation', 'electricity', 'buildings', 'health', 'agriculture', 'environment', 'housing', 'other');
  CREATE TYPE "public"."enum_development_projects_project_status" AS ENUM('proposed', 'approved', 'in_progress', 'on_hold', 'completed', 'cancelled');
  CREATE TYPE "public"."enum_development_projects_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__development_projects_v_version_category" AS ENUM('roads', 'water', 'sanitation', 'electricity', 'buildings', 'health', 'agriculture', 'environment', 'housing', 'other');
  CREATE TYPE "public"."enum__development_projects_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__development_projects_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_project_updates_visibility" AS ENUM('public', 'internal');
  CREATE TYPE "public"."enum_documents_kind" AS ENUM('sanction', 'estimate', 'work_order', 'bill', 'progress_report', 'completion_report', 'meeting_notice', 'minutes', 'other');
  CREATE TYPE "public"."enum_documents_visibility" AS ENUM('internal', 'public');
  CREATE TYPE "public"."enum_fund_transactions_type" AS ENUM('allocation', 'receipt', 'expenditure', 'reversal');
  CREATE TYPE "public"."enum_fund_transactions_approval_status" AS ENUM('draft', 'submitted', 'approved', 'rejected');
  CREATE TYPE "public"."enum_fund_transactions_reversed_type" AS ENUM('allocation', 'receipt', 'expenditure');
  CREATE TYPE "public"."enum_meetings_type" AS ENUM('gram_sabha', 'ward_sabha', 'panchayat_general', 'special');
  CREATE TYPE "public"."enum_meetings_meeting_status" AS ENUM('scheduled', 'held', 'postponed', 'cancelled');
  CREATE TYPE "public"."enum_meetings_minutes_status" AS ENUM('none', 'draft', 'approved');
  CREATE TYPE "public"."enum_meetings_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__meetings_v_version_type" AS ENUM('gram_sabha', 'ward_sabha', 'panchayat_general', 'special');
  CREATE TYPE "public"."enum__meetings_v_version_minutes_status" AS ENUM('none', 'draft', 'approved');
  CREATE TYPE "public"."enum__meetings_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__meetings_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_meeting_resolutions_decision" AS ENUM('passed', 'rejected', 'deferred');
  CREATE TYPE "public"."enum_announcements_category" AS ENUM('general', 'water', 'electricity', 'road', 'health_safety', 'emergency');
  CREATE TYPE "public"."enum_announcements_issued_by_role" AS ENUM('super-admin', 'staff');
  CREATE TYPE "public"."enum_announcements_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__announcements_v_version_category" AS ENUM('general', 'water', 'electricity', 'road', 'health_safety', 'emergency');
  CREATE TYPE "public"."enum__announcements_v_version_issued_by_role" AS ENUM('super-admin', 'staff');
  CREATE TYPE "public"."enum__announcements_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__announcements_v_published_locale" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_funding_sources_type" AS ENUM('central', 'state', 'own', 'grant', 'other');
  CREATE TYPE "public"."enum_financial_years_status" AS ENUM('open', 'closed');
  ALTER TYPE "public"."enum_pages_blocks_category_map_groups" ADD VALUE 'development';
  ALTER TYPE "public"."enum__pages_v_blocks_category_map_groups" ADD VALUE 'development';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'finance.submitted';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'finance.approved';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'finance.rejected';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'finance.withdrawn';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.scheduled';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.notice_published';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.postponed';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.cancelled';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.held';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.minutes_approved';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'meeting.resolution_added';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'announcement.emergency_issued';
  ALTER TYPE "public"."enum_audit_log_action" ADD VALUE 'announcement.notices_sent';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'development-projects';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'finance';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'meetings';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'announcements';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'development-projects';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'finance';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'meetings';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'announcements';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'development-projects' BEFORE 'users';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'fund-transactions' BEFORE 'users';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'meetings' BEFORE 'users';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'announcements' BEFORE 'users';
  CREATE TABLE "development_projects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category" "enum_development_projects_category",
  	"status" "enum_development_projects_project_status" DEFAULT 'proposed',
  	"progress_percent" numeric DEFAULT 0,
  	"estimated_cost_paise" numeric,
  	"approved_budget_paise" numeric,
  	"financial_year_id" integer,
  	"assigned_department_id" integer,
  	"agency_contact" varchar,
  	"start_date" timestamp(3) with time zone,
  	"expected_completion_date" timestamp(3) with time zone,
  	"actual_completion_date" timestamp(3) with time zone,
  	"ward" varchar,
  	"place_id" integer,
  	"latitude" numeric,
  	"longitude" numeric,
  	"coordinates_verified" boolean DEFAULT false,
  	"coordinates_source" varchar,
  	"cover_image_id" integer,
  	"internal_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_development_projects_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "development_projects_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"description" jsonb,
  	"implementing_agency" varchar,
  	"location_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "development_projects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"funding_sources_id" integer,
  	"resident_submissions_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "_development_projects_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_category" "enum__development_projects_v_version_category",
  	"version_status" "enum_development_projects_project_status" DEFAULT 'proposed',
  	"version_progress_percent" numeric DEFAULT 0,
  	"version_estimated_cost_paise" numeric,
  	"version_approved_budget_paise" numeric,
  	"version_financial_year_id" integer,
  	"version_assigned_department_id" integer,
  	"version_agency_contact" varchar,
  	"version_start_date" timestamp(3) with time zone,
  	"version_expected_completion_date" timestamp(3) with time zone,
  	"version_actual_completion_date" timestamp(3) with time zone,
  	"version_ward" varchar,
  	"version_place_id" integer,
  	"version_latitude" numeric,
  	"version_longitude" numeric,
  	"version_coordinates_verified" boolean DEFAULT false,
  	"version_coordinates_source" varchar,
  	"version_cover_image_id" integer,
  	"version_internal_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__development_projects_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__development_projects_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_development_projects_v_locales" (
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_description" jsonb,
  	"version_implementing_agency" varchar,
  	"version_location_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_development_projects_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"funding_sources_id" integer,
  	"resident_submissions_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "project_updates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"project_id" integer NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"progress_percent" numeric,
  	"visibility" "enum_project_updates_visibility" DEFAULT 'public' NOT NULL,
  	"author_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "project_updates_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "project_updates_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_documents_kind" DEFAULT 'other' NOT NULL,
  	"visibility" "enum_documents_visibility" DEFAULT 'internal' NOT NULL,
  	"project_id" integer,
  	"transaction_id" integer,
  	"meeting_id" integer,
  	"uploaded_by_id" integer,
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
  
  CREATE TABLE "documents_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "fund_transactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_fund_transactions_type" NOT NULL,
  	"approval_status" "enum_fund_transactions_approval_status" DEFAULT 'draft' NOT NULL,
  	"funding_source_id" integer NOT NULL,
  	"financial_year_id" integer NOT NULL,
  	"amount_paise" numeric,
  	"date" timestamp(3) with time zone NOT NULL,
  	"project_id" integer,
  	"voucher_number" varchar,
  	"payee" varchar,
  	"reversal_of_id" integer,
  	"not_duplicate" boolean DEFAULT false,
  	"rejection_reason" varchar,
  	"internal_notes" varchar,
  	"created_by_id" integer,
  	"submitted_by_id" integer,
  	"decided_by_id" integer,
  	"submitted_at" timestamp(3) with time zone,
  	"decided_at" timestamp(3) with time zone,
  	"reversed_type" "enum_fund_transactions_reversed_type",
  	"voucher_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "fund_transactions_locales" (
  	"description" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "meetings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"type" "enum_meetings_type" DEFAULT 'gram_sabha',
  	"status" "enum_meetings_meeting_status" DEFAULT 'scheduled',
  	"starts_at" timestamp(3) with time zone,
  	"ward" varchar,
  	"attendees_count" numeric,
  	"quorum_required" numeric,
  	"members_present" numeric,
  	"members_total" numeric,
  	"minutes_status" "enum_meetings_minutes_status" DEFAULT 'none',
  	"minutes_approved_at" timestamp(3) with time zone,
  	"minutes_approved_by_id" integer,
  	"assigned_department_id" integer,
  	"notice_published_at" timestamp(3) with time zone,
  	"notice_key" varchar,
  	"internal_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_meetings_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "meetings_locales" (
  	"title" varchar,
  	"venue" varchar,
  	"agenda" jsonb,
  	"status_note" varchar,
  	"minutes" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "meetings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "_meetings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_type" "enum__meetings_v_version_type" DEFAULT 'gram_sabha',
  	"version_status" "enum_meetings_meeting_status" DEFAULT 'scheduled',
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ward" varchar,
  	"version_attendees_count" numeric,
  	"version_quorum_required" numeric,
  	"version_members_present" numeric,
  	"version_members_total" numeric,
  	"version_minutes_status" "enum__meetings_v_version_minutes_status" DEFAULT 'none',
  	"version_minutes_approved_at" timestamp(3) with time zone,
  	"version_minutes_approved_by_id" integer,
  	"version_assigned_department_id" integer,
  	"version_notice_published_at" timestamp(3) with time zone,
  	"version_notice_key" varchar,
  	"version_internal_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__meetings_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__meetings_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_meetings_v_locales" (
  	"version_title" varchar,
  	"version_venue" varchar,
  	"version_agenda" jsonb,
  	"version_status_note" varchar,
  	"version_minutes" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_meetings_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "meeting_resolutions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"meeting_id" integer NOT NULL,
  	"number" varchar,
  	"decision" "enum_meeting_resolutions_decision" DEFAULT 'passed' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "meeting_resolutions_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "meeting_resolutions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"development_projects_id" integer
  );
  
  CREATE TABLE "announcements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"category" "enum_announcements_category" DEFAULT 'general',
  	"publish_from" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone,
  	"live_from" timestamp(3) with time zone,
  	"notices_sent_at" timestamp(3) with time zone,
  	"issued_by_role" "enum_announcements_issued_by_role",
  	"internal_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_announcements_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "announcements_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "announcements_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "_announcements_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_category" "enum__announcements_v_version_category" DEFAULT 'general',
  	"version_publish_from" timestamp(3) with time zone,
  	"version_expires_at" timestamp(3) with time zone,
  	"version_live_from" timestamp(3) with time zone,
  	"version_notices_sent_at" timestamp(3) with time zone,
  	"version_issued_by_role" "enum__announcements_v_version_issued_by_role",
  	"version_internal_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__announcements_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__announcements_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_announcements_v_locales" (
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_body" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_announcements_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "funding_sources" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_funding_sources_type" NOT NULL,
  	"scheme_code" varchar,
  	"verified" boolean DEFAULT false,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "funding_sources_locales" (
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "financial_years" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"start_date" timestamp(3) with time zone,
  	"end_date" timestamp(3) with time zone,
  	"status" "enum_financial_years_status" DEFAULT 'open' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "development_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "development_texts_locales" (
  	"projects_heading" varchar,
  	"projects_intro" varchar,
  	"projects_search_label" varchar,
  	"projects_search_placeholder" varchar,
  	"projects_search_button" varchar,
  	"projects_filter_status" varchar,
  	"projects_filter_category" varchar,
  	"projects_filter_year" varchar,
  	"projects_filter_all" varchar,
  	"projects_empty" varchar,
  	"projects_empty_filtered" varchar,
  	"projects_result_count" varchar,
  	"projects_pages_label" varchar,
  	"projects_previous" varchar,
  	"projects_next" varchar,
  	"projects_page_of" varchar,
  	"projects_reference_label" varchar,
  	"projects_status_label" varchar,
  	"projects_category_label" varchar,
  	"projects_progress_label" varchar,
  	"projects_estimated_cost_label" varchar,
  	"projects_approved_budget_label" varchar,
  	"projects_funding_label" varchar,
  	"projects_verified_source" varchar,
  	"projects_year_label" varchar,
  	"projects_department_label" varchar,
  	"projects_agency_label" varchar,
  	"projects_location_label" varchar,
  	"projects_ward_label" varchar,
  	"projects_start_label" varchar,
  	"projects_expected_label" varchar,
  	"projects_completed_label" varchar,
  	"projects_not_set" varchar,
  	"projects_figures_note" varchar,
  	"projects_updates_heading" varchar,
  	"projects_no_updates" varchar,
  	"projects_documents_heading" varchar,
  	"projects_download" varchar,
  	"projects_back_to_list" varchar,
  	"projects_map_heading" varchar,
  	"projects_map_group" varchar,
  	"projects_suggestion_linked" varchar,
  	"statuses_proposed" varchar,
  	"statuses_approved" varchar,
  	"statuses_in_progress" varchar,
  	"statuses_on_hold" varchar,
  	"statuses_completed" varchar,
  	"statuses_cancelled" varchar,
  	"categories_roads" varchar,
  	"categories_water" varchar,
  	"categories_sanitation" varchar,
  	"categories_electricity" varchar,
  	"categories_buildings" varchar,
  	"categories_health" varchar,
  	"categories_agriculture" varchar,
  	"categories_environment" varchar,
  	"categories_housing" varchar,
  	"categories_other" varchar,
  	"finance_heading" varchar,
  	"finance_intro" varchar,
  	"finance_year_label" varchar,
  	"finance_all_years" varchar,
  	"finance_show_button" varchar,
  	"finance_by_source_heading" varchar,
  	"finance_source_col" varchar,
  	"finance_allocated_col" varchar,
  	"finance_received_col" varchar,
  	"finance_verified_col" varchar,
  	"finance_spent_col" varchar,
  	"finance_balance_col" varchar,
  	"finance_total_row" varchar,
  	"finance_by_project_heading" varchar,
  	"finance_project_col" varchar,
  	"finance_budget_col" varchar,
  	"finance_entries_heading" varchar,
  	"finance_date_col" varchar,
  	"finance_type_col" varchar,
  	"finance_amount_col" varchar,
  	"finance_voucher_col" varchar,
  	"finance_payee_col" varchar,
  	"finance_documents_col" varchar,
  	"finance_no_entries" varchar,
  	"finance_download_csv" varchar,
  	"finance_approved_note" varchar,
  	"finance_type_allocation" varchar,
  	"finance_type_receipt" varchar,
  	"finance_type_expenditure" varchar,
  	"finance_type_reversal" varchar,
  	"finance_project_spent_label" varchar,
  	"finance_unpublished_project" varchar,
  	"notices_project_approved" varchar,
  	"notices_project_completed" varchar,
  	"notices_project_message" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "meeting_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "meeting_texts_locales" (
  	"list_heading" varchar,
  	"list_intro" varchar,
  	"list_upcoming_heading" varchar,
  	"list_past_heading" varchar,
  	"list_no_upcoming" varchar,
  	"list_no_past" varchar,
  	"list_filter_type" varchar,
  	"list_filter_all" varchar,
  	"list_show_button" varchar,
  	"list_pages_label" varchar,
  	"list_previous" varchar,
  	"list_next" varchar,
  	"list_page_of" varchar,
  	"detail_when_label" varchar,
  	"detail_venue_label" varchar,
  	"detail_type_label" varchar,
  	"detail_ward_label" varchar,
  	"detail_status_label" varchar,
  	"detail_status_note_label" varchar,
  	"detail_agenda_heading" varchar,
  	"detail_attendance_heading" varchar,
  	"detail_attendees_label" varchar,
  	"detail_quorum_label" varchar,
  	"detail_quorum_met" varchar,
  	"detail_quorum_not_met" varchar,
  	"detail_members_label" varchar,
  	"detail_minutes_heading" varchar,
  	"detail_minutes_pending" varchar,
  	"detail_resolutions_heading" varchar,
  	"detail_no_resolutions" varchar,
  	"detail_decision_label" varchar,
  	"detail_related_projects_label" varchar,
  	"detail_documents_heading" varchar,
  	"detail_download" varchar,
  	"detail_back_to_list" varchar,
  	"detail_notice_published_label" varchar,
  	"types_gram_sabha" varchar,
  	"types_ward_sabha" varchar,
  	"types_panchayat_general" varchar,
  	"types_special" varchar,
  	"statuses_scheduled" varchar,
  	"statuses_held" varchar,
  	"statuses_postponed" varchar,
  	"statuses_cancelled" varchar,
  	"decisions_passed" varchar,
  	"decisions_rejected" varchar,
  	"decisions_deferred" varchar,
  	"notices_scheduled" varchar,
  	"notices_postponed" varchar,
  	"notices_cancelled" varchar,
  	"notices_message" varchar,
  	"project_page_resolutions_heading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "announcement_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "announcement_texts_locales" (
  	"list_heading" varchar,
  	"list_intro" varchar,
  	"list_live_heading" varchar,
  	"list_archive_heading" varchar,
  	"list_no_live" varchar,
  	"list_no_archive" varchar,
  	"list_filter_category" varchar,
  	"list_filter_all" varchar,
  	"list_show_button" varchar,
  	"list_pages_label" varchar,
  	"list_previous" varchar,
  	"list_next" varchar,
  	"list_page_of" varchar,
  	"detail_category_label" varchar,
  	"detail_published_label" varchar,
  	"detail_expires_label" varchar,
  	"detail_expired_notice" varchar,
  	"detail_back_to_list" varchar,
  	"categories_general" varchar,
  	"categories_water" varchar,
  	"categories_electricity" varchar,
  	"categories_road" varchar,
  	"categories_health_safety" varchar,
  	"categories_emergency" varchar,
  	"banner_emergency_label" varchar,
  	"banner_issued_by_super_admin" varchar,
  	"banner_issued_by_staff" varchar,
  	"banner_read_more" varchar,
  	"home_strip_heading" varchar,
  	"home_view_all" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "dashboard_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "dashboard_texts_locales" (
  	"dashboard_heading" varchar,
  	"dashboard_intro" varchar,
  	"dashboard_projects_heading" varchar,
  	"dashboard_total_projects" varchar,
  	"dashboard_proposed" varchar,
  	"dashboard_approved" varchar,
  	"dashboard_in_progress" varchar,
  	"dashboard_on_hold" varchar,
  	"dashboard_completed" varchar,
  	"dashboard_cancelled" varchar,
  	"dashboard_view_projects" varchar,
  	"dashboard_finance_heading" varchar,
  	"dashboard_verified_received" varchar,
  	"dashboard_spent" varchar,
  	"dashboard_balance" varchar,
  	"dashboard_received_note" varchar,
  	"dashboard_view_finance" varchar,
  	"dashboard_updates_heading" varchar,
  	"dashboard_no_updates" varchar,
  	"dashboard_decisions_heading" varchar,
  	"dashboard_no_decisions" varchar,
  	"dashboard_view_meetings" varchar,
  	"dashboard_announcements_heading" varchar,
  	"dashboard_no_announcements" varchar,
  	"dashboard_view_announcements" varchar,
  	"dashboard_figures_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "development_projects_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "project_updates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "documents_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fund_transactions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "meetings_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "meeting_resolutions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "announcements_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "funding_sources_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "financial_years_id" integer;
  ALTER TABLE "development_projects" ADD CONSTRAINT "development_projects_financial_year_id_financial_years_id_fk" FOREIGN KEY ("financial_year_id") REFERENCES "public"."financial_years"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "development_projects" ADD CONSTRAINT "development_projects_assigned_department_id_departments_id_fk" FOREIGN KEY ("assigned_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "development_projects" ADD CONSTRAINT "development_projects_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "development_projects" ADD CONSTRAINT "development_projects_cover_image_id_media_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "development_projects_locales" ADD CONSTRAINT "development_projects_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_projects_rels" ADD CONSTRAINT "development_projects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_projects_rels" ADD CONSTRAINT "development_projects_rels_funding_sources_fk" FOREIGN KEY ("funding_sources_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_projects_rels" ADD CONSTRAINT "development_projects_rels_resident_submissions_fk" FOREIGN KEY ("resident_submissions_id") REFERENCES "public"."resident_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_projects_rels" ADD CONSTRAINT "development_projects_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_parent_id_development_projects_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."development_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_version_financial_year_id_financial_years_id_fk" FOREIGN KEY ("version_financial_year_id") REFERENCES "public"."financial_years"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_version_assigned_department_id_departments_id_fk" FOREIGN KEY ("version_assigned_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_version_place_id_places_id_fk" FOREIGN KEY ("version_place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v" ADD CONSTRAINT "_development_projects_v_version_cover_image_id_media_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_development_projects_v_locales" ADD CONSTRAINT "_development_projects_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_development_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_development_projects_v_rels" ADD CONSTRAINT "_development_projects_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_development_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_development_projects_v_rels" ADD CONSTRAINT "_development_projects_v_rels_funding_sources_fk" FOREIGN KEY ("funding_sources_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_development_projects_v_rels" ADD CONSTRAINT "_development_projects_v_rels_resident_submissions_fk" FOREIGN KEY ("resident_submissions_id") REFERENCES "public"."resident_submissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_development_projects_v_rels" ADD CONSTRAINT "_development_projects_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "project_updates" ADD CONSTRAINT "project_updates_project_id_development_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."development_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "project_updates" ADD CONSTRAINT "project_updates_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "project_updates_locales" ADD CONSTRAINT "project_updates_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."project_updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "project_updates_rels" ADD CONSTRAINT "project_updates_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."project_updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "project_updates_rels" ADD CONSTRAINT "project_updates_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "documents" ADD CONSTRAINT "documents_project_id_development_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."development_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "documents" ADD CONSTRAINT "documents_transaction_id_fund_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."fund_transactions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "documents" ADD CONSTRAINT "documents_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "documents_locales" ADD CONSTRAINT "documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_funding_source_id_funding_sources_id_fk" FOREIGN KEY ("funding_source_id") REFERENCES "public"."funding_sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_financial_year_id_financial_years_id_fk" FOREIGN KEY ("financial_year_id") REFERENCES "public"."financial_years"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_project_id_development_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."development_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_reversal_of_id_fund_transactions_id_fk" FOREIGN KEY ("reversal_of_id") REFERENCES "public"."fund_transactions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_submitted_by_id_users_id_fk" FOREIGN KEY ("submitted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions" ADD CONSTRAINT "fund_transactions_decided_by_id_users_id_fk" FOREIGN KEY ("decided_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "fund_transactions_locales" ADD CONSTRAINT "fund_transactions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."fund_transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meetings" ADD CONSTRAINT "meetings_minutes_approved_by_id_users_id_fk" FOREIGN KEY ("minutes_approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meetings" ADD CONSTRAINT "meetings_assigned_department_id_departments_id_fk" FOREIGN KEY ("assigned_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meetings_locales" ADD CONSTRAINT "meetings_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meetings_rels" ADD CONSTRAINT "meetings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meetings_rels" ADD CONSTRAINT "meetings_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meetings_v" ADD CONSTRAINT "_meetings_v_parent_id_meetings_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."meetings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_meetings_v" ADD CONSTRAINT "_meetings_v_version_minutes_approved_by_id_users_id_fk" FOREIGN KEY ("version_minutes_approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_meetings_v" ADD CONSTRAINT "_meetings_v_version_assigned_department_id_departments_id_fk" FOREIGN KEY ("version_assigned_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_meetings_v_locales" ADD CONSTRAINT "_meetings_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_meetings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meetings_v_rels" ADD CONSTRAINT "_meetings_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_meetings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_meetings_v_rels" ADD CONSTRAINT "_meetings_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meeting_resolutions" ADD CONSTRAINT "meeting_resolutions_meeting_id_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meeting_resolutions_locales" ADD CONSTRAINT "meeting_resolutions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."meeting_resolutions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meeting_resolutions_rels" ADD CONSTRAINT "meeting_resolutions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."meeting_resolutions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meeting_resolutions_rels" ADD CONSTRAINT "meeting_resolutions_rels_development_projects_fk" FOREIGN KEY ("development_projects_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "announcements_locales" ADD CONSTRAINT "announcements_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "announcements_rels" ADD CONSTRAINT "announcements_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "announcements_rels" ADD CONSTRAINT "announcements_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_announcements_v" ADD CONSTRAINT "_announcements_v_parent_id_announcements_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."announcements"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_announcements_v_locales" ADD CONSTRAINT "_announcements_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_announcements_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_announcements_v_rels" ADD CONSTRAINT "_announcements_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_announcements_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_announcements_v_rels" ADD CONSTRAINT "_announcements_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funding_sources_locales" ADD CONSTRAINT "funding_sources_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_texts_locales" ADD CONSTRAINT "development_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."development_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "meeting_texts_locales" ADD CONSTRAINT "meeting_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."meeting_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "announcement_texts_locales" ADD CONSTRAINT "announcement_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."announcement_texts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dashboard_texts_locales" ADD CONSTRAINT "dashboard_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dashboard_texts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "development_projects_status_idx" ON "development_projects" USING btree ("status");
  CREATE INDEX "development_projects_financial_year_idx" ON "development_projects" USING btree ("financial_year_id");
  CREATE INDEX "development_projects_assigned_department_idx" ON "development_projects" USING btree ("assigned_department_id");
  CREATE INDEX "development_projects_place_idx" ON "development_projects" USING btree ("place_id");
  CREATE INDEX "development_projects_cover_image_idx" ON "development_projects" USING btree ("cover_image_id");
  CREATE INDEX "development_projects_updated_at_idx" ON "development_projects" USING btree ("updated_at");
  CREATE INDEX "development_projects_created_at_idx" ON "development_projects" USING btree ("created_at");
  CREATE INDEX "development_projects__status_idx" ON "development_projects" USING btree ("_status");
  CREATE UNIQUE INDEX "development_projects_locales_locale_parent_id_unique" ON "development_projects_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "development_projects_locales_parent_id_idx" ON "development_projects_locales" USING btree ("_parent_id");
  CREATE INDEX "development_projects_rels_order_idx" ON "development_projects_rels" USING btree ("order");
  CREATE INDEX "development_projects_rels_parent_idx" ON "development_projects_rels" USING btree ("parent_id");
  CREATE INDEX "development_projects_rels_path_idx" ON "development_projects_rels" USING btree ("path");
  CREATE INDEX "development_projects_rels_funding_sources_id_idx" ON "development_projects_rels" USING btree ("funding_sources_id");
  CREATE INDEX "development_projects_rels_resident_submissions_id_idx" ON "development_projects_rels" USING btree ("resident_submissions_id");
  CREATE INDEX "development_projects_rels_users_id_idx" ON "development_projects_rels" USING btree ("users_id");
  CREATE INDEX "_development_projects_v_parent_idx" ON "_development_projects_v" USING btree ("parent_id");
  CREATE INDEX "_development_projects_v_version_version_status_idx" ON "_development_projects_v" USING btree ("version_status");
  CREATE INDEX "_development_projects_v_version_version_financial_year_idx" ON "_development_projects_v" USING btree ("version_financial_year_id");
  CREATE INDEX "_development_projects_v_version_version_assigned_departm_idx" ON "_development_projects_v" USING btree ("version_assigned_department_id");
  CREATE INDEX "_development_projects_v_version_version_place_idx" ON "_development_projects_v" USING btree ("version_place_id");
  CREATE INDEX "_development_projects_v_version_version_cover_image_idx" ON "_development_projects_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_development_projects_v_version_version_updated_at_idx" ON "_development_projects_v" USING btree ("version_updated_at");
  CREATE INDEX "_development_projects_v_version_version_created_at_idx" ON "_development_projects_v" USING btree ("version_created_at");
  CREATE INDEX "_development_projects_v_version_version__status_idx" ON "_development_projects_v" USING btree ("version__status");
  CREATE INDEX "_development_projects_v_created_at_idx" ON "_development_projects_v" USING btree ("created_at");
  CREATE INDEX "_development_projects_v_updated_at_idx" ON "_development_projects_v" USING btree ("updated_at");
  CREATE INDEX "_development_projects_v_snapshot_idx" ON "_development_projects_v" USING btree ("snapshot");
  CREATE INDEX "_development_projects_v_published_locale_idx" ON "_development_projects_v" USING btree ("published_locale");
  CREATE INDEX "_development_projects_v_latest_idx" ON "_development_projects_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_development_projects_v_locales_locale_parent_id_unique" ON "_development_projects_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_development_projects_v_locales_parent_id_idx" ON "_development_projects_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_development_projects_v_rels_order_idx" ON "_development_projects_v_rels" USING btree ("order");
  CREATE INDEX "_development_projects_v_rels_parent_idx" ON "_development_projects_v_rels" USING btree ("parent_id");
  CREATE INDEX "_development_projects_v_rels_path_idx" ON "_development_projects_v_rels" USING btree ("path");
  CREATE INDEX "_development_projects_v_rels_funding_sources_id_idx" ON "_development_projects_v_rels" USING btree ("funding_sources_id");
  CREATE INDEX "_development_projects_v_rels_resident_submissions_id_idx" ON "_development_projects_v_rels" USING btree ("resident_submissions_id");
  CREATE INDEX "_development_projects_v_rels_users_id_idx" ON "_development_projects_v_rels" USING btree ("users_id");
  CREATE INDEX "project_updates_project_idx" ON "project_updates" USING btree ("project_id");
  CREATE INDEX "project_updates_date_idx" ON "project_updates" USING btree ("date");
  CREATE INDEX "project_updates_author_idx" ON "project_updates" USING btree ("author_id");
  CREATE INDEX "project_updates_updated_at_idx" ON "project_updates" USING btree ("updated_at");
  CREATE INDEX "project_updates_created_at_idx" ON "project_updates" USING btree ("created_at");
  CREATE UNIQUE INDEX "project_updates_locales_locale_parent_id_unique" ON "project_updates_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "project_updates_locales_parent_id_idx" ON "project_updates_locales" USING btree ("_parent_id");
  CREATE INDEX "project_updates_rels_order_idx" ON "project_updates_rels" USING btree ("order");
  CREATE INDEX "project_updates_rels_parent_idx" ON "project_updates_rels" USING btree ("parent_id");
  CREATE INDEX "project_updates_rels_path_idx" ON "project_updates_rels" USING btree ("path");
  CREATE INDEX "project_updates_rels_media_id_idx" ON "project_updates_rels" USING btree ("media_id");
  CREATE INDEX "documents_project_idx" ON "documents" USING btree ("project_id");
  CREATE INDEX "documents_transaction_idx" ON "documents" USING btree ("transaction_id");
  CREATE INDEX "documents_meeting_idx" ON "documents" USING btree ("meeting_id");
  CREATE INDEX "documents_uploaded_by_idx" ON "documents" USING btree ("uploaded_by_id");
  CREATE INDEX "documents_updated_at_idx" ON "documents" USING btree ("updated_at");
  CREATE INDEX "documents_created_at_idx" ON "documents" USING btree ("created_at");
  CREATE UNIQUE INDEX "documents_filename_idx" ON "documents" USING btree ("filename");
  CREATE UNIQUE INDEX "documents_locales_locale_parent_id_unique" ON "documents_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "documents_locales_parent_id_idx" ON "documents_locales" USING btree ("_parent_id");
  CREATE INDEX "fund_transactions_approval_status_idx" ON "fund_transactions" USING btree ("approval_status");
  CREATE INDEX "fund_transactions_funding_source_idx" ON "fund_transactions" USING btree ("funding_source_id");
  CREATE INDEX "fund_transactions_financial_year_idx" ON "fund_transactions" USING btree ("financial_year_id");
  CREATE INDEX "fund_transactions_date_idx" ON "fund_transactions" USING btree ("date");
  CREATE INDEX "fund_transactions_project_idx" ON "fund_transactions" USING btree ("project_id");
  CREATE INDEX "fund_transactions_reversal_of_idx" ON "fund_transactions" USING btree ("reversal_of_id");
  CREATE INDEX "fund_transactions_created_by_idx" ON "fund_transactions" USING btree ("created_by_id");
  CREATE INDEX "fund_transactions_submitted_by_idx" ON "fund_transactions" USING btree ("submitted_by_id");
  CREATE INDEX "fund_transactions_decided_by_idx" ON "fund_transactions" USING btree ("decided_by_id");
  CREATE INDEX "fund_transactions_voucher_key_idx" ON "fund_transactions" USING btree ("voucher_key");
  CREATE INDEX "fund_transactions_updated_at_idx" ON "fund_transactions" USING btree ("updated_at");
  CREATE INDEX "fund_transactions_created_at_idx" ON "fund_transactions" USING btree ("created_at");
  CREATE UNIQUE INDEX "fund_transactions_locales_locale_parent_id_unique" ON "fund_transactions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "fund_transactions_locales_parent_id_idx" ON "fund_transactions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "meetings_slug_idx" ON "meetings" USING btree ("slug");
  CREATE INDEX "meetings_status_idx" ON "meetings" USING btree ("status");
  CREATE INDEX "meetings_starts_at_idx" ON "meetings" USING btree ("starts_at");
  CREATE INDEX "meetings_minutes_approved_by_idx" ON "meetings" USING btree ("minutes_approved_by_id");
  CREATE INDEX "meetings_assigned_department_idx" ON "meetings" USING btree ("assigned_department_id");
  CREATE INDEX "meetings_updated_at_idx" ON "meetings" USING btree ("updated_at");
  CREATE INDEX "meetings_created_at_idx" ON "meetings" USING btree ("created_at");
  CREATE INDEX "meetings__status_idx" ON "meetings" USING btree ("_status");
  CREATE UNIQUE INDEX "meetings_locales_locale_parent_id_unique" ON "meetings_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "meetings_locales_parent_id_idx" ON "meetings_locales" USING btree ("_parent_id");
  CREATE INDEX "meetings_rels_order_idx" ON "meetings_rels" USING btree ("order");
  CREATE INDEX "meetings_rels_parent_idx" ON "meetings_rels" USING btree ("parent_id");
  CREATE INDEX "meetings_rels_path_idx" ON "meetings_rels" USING btree ("path");
  CREATE INDEX "meetings_rels_users_id_idx" ON "meetings_rels" USING btree ("users_id");
  CREATE INDEX "_meetings_v_parent_idx" ON "_meetings_v" USING btree ("parent_id");
  CREATE INDEX "_meetings_v_version_version_slug_idx" ON "_meetings_v" USING btree ("version_slug");
  CREATE INDEX "_meetings_v_version_version_status_idx" ON "_meetings_v" USING btree ("version_status");
  CREATE INDEX "_meetings_v_version_version_starts_at_idx" ON "_meetings_v" USING btree ("version_starts_at");
  CREATE INDEX "_meetings_v_version_version_minutes_approved_by_idx" ON "_meetings_v" USING btree ("version_minutes_approved_by_id");
  CREATE INDEX "_meetings_v_version_version_assigned_department_idx" ON "_meetings_v" USING btree ("version_assigned_department_id");
  CREATE INDEX "_meetings_v_version_version_updated_at_idx" ON "_meetings_v" USING btree ("version_updated_at");
  CREATE INDEX "_meetings_v_version_version_created_at_idx" ON "_meetings_v" USING btree ("version_created_at");
  CREATE INDEX "_meetings_v_version_version__status_idx" ON "_meetings_v" USING btree ("version__status");
  CREATE INDEX "_meetings_v_created_at_idx" ON "_meetings_v" USING btree ("created_at");
  CREATE INDEX "_meetings_v_updated_at_idx" ON "_meetings_v" USING btree ("updated_at");
  CREATE INDEX "_meetings_v_snapshot_idx" ON "_meetings_v" USING btree ("snapshot");
  CREATE INDEX "_meetings_v_published_locale_idx" ON "_meetings_v" USING btree ("published_locale");
  CREATE INDEX "_meetings_v_latest_idx" ON "_meetings_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_meetings_v_locales_locale_parent_id_unique" ON "_meetings_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_meetings_v_locales_parent_id_idx" ON "_meetings_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_meetings_v_rels_order_idx" ON "_meetings_v_rels" USING btree ("order");
  CREATE INDEX "_meetings_v_rels_parent_idx" ON "_meetings_v_rels" USING btree ("parent_id");
  CREATE INDEX "_meetings_v_rels_path_idx" ON "_meetings_v_rels" USING btree ("path");
  CREATE INDEX "_meetings_v_rels_users_id_idx" ON "_meetings_v_rels" USING btree ("users_id");
  CREATE INDEX "meeting_resolutions_meeting_idx" ON "meeting_resolutions" USING btree ("meeting_id");
  CREATE INDEX "meeting_resolutions_updated_at_idx" ON "meeting_resolutions" USING btree ("updated_at");
  CREATE INDEX "meeting_resolutions_created_at_idx" ON "meeting_resolutions" USING btree ("created_at");
  CREATE UNIQUE INDEX "meeting_resolutions_locales_locale_parent_id_unique" ON "meeting_resolutions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "meeting_resolutions_locales_parent_id_idx" ON "meeting_resolutions_locales" USING btree ("_parent_id");
  CREATE INDEX "meeting_resolutions_rels_order_idx" ON "meeting_resolutions_rels" USING btree ("order");
  CREATE INDEX "meeting_resolutions_rels_parent_idx" ON "meeting_resolutions_rels" USING btree ("parent_id");
  CREATE INDEX "meeting_resolutions_rels_path_idx" ON "meeting_resolutions_rels" USING btree ("path");
  CREATE INDEX "meeting_resolutions_rels_development_projects_id_idx" ON "meeting_resolutions_rels" USING btree ("development_projects_id");
  CREATE UNIQUE INDEX "announcements_slug_idx" ON "announcements" USING btree ("slug");
  CREATE INDEX "announcements_category_idx" ON "announcements" USING btree ("category");
  CREATE INDEX "announcements_expires_at_idx" ON "announcements" USING btree ("expires_at");
  CREATE INDEX "announcements_live_from_idx" ON "announcements" USING btree ("live_from");
  CREATE INDEX "announcements_updated_at_idx" ON "announcements" USING btree ("updated_at");
  CREATE INDEX "announcements_created_at_idx" ON "announcements" USING btree ("created_at");
  CREATE INDEX "announcements__status_idx" ON "announcements" USING btree ("_status");
  CREATE UNIQUE INDEX "announcements_locales_locale_parent_id_unique" ON "announcements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "announcements_locales_parent_id_idx" ON "announcements_locales" USING btree ("_parent_id");
  CREATE INDEX "announcements_rels_order_idx" ON "announcements_rels" USING btree ("order");
  CREATE INDEX "announcements_rels_parent_idx" ON "announcements_rels" USING btree ("parent_id");
  CREATE INDEX "announcements_rels_path_idx" ON "announcements_rels" USING btree ("path");
  CREATE INDEX "announcements_rels_users_id_idx" ON "announcements_rels" USING btree ("users_id");
  CREATE INDEX "_announcements_v_parent_idx" ON "_announcements_v" USING btree ("parent_id");
  CREATE INDEX "_announcements_v_version_version_slug_idx" ON "_announcements_v" USING btree ("version_slug");
  CREATE INDEX "_announcements_v_version_version_category_idx" ON "_announcements_v" USING btree ("version_category");
  CREATE INDEX "_announcements_v_version_version_expires_at_idx" ON "_announcements_v" USING btree ("version_expires_at");
  CREATE INDEX "_announcements_v_version_version_live_from_idx" ON "_announcements_v" USING btree ("version_live_from");
  CREATE INDEX "_announcements_v_version_version_updated_at_idx" ON "_announcements_v" USING btree ("version_updated_at");
  CREATE INDEX "_announcements_v_version_version_created_at_idx" ON "_announcements_v" USING btree ("version_created_at");
  CREATE INDEX "_announcements_v_version_version__status_idx" ON "_announcements_v" USING btree ("version__status");
  CREATE INDEX "_announcements_v_created_at_idx" ON "_announcements_v" USING btree ("created_at");
  CREATE INDEX "_announcements_v_updated_at_idx" ON "_announcements_v" USING btree ("updated_at");
  CREATE INDEX "_announcements_v_snapshot_idx" ON "_announcements_v" USING btree ("snapshot");
  CREATE INDEX "_announcements_v_published_locale_idx" ON "_announcements_v" USING btree ("published_locale");
  CREATE INDEX "_announcements_v_latest_idx" ON "_announcements_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_announcements_v_locales_locale_parent_id_unique" ON "_announcements_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_announcements_v_locales_parent_id_idx" ON "_announcements_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_announcements_v_rels_order_idx" ON "_announcements_v_rels" USING btree ("order");
  CREATE INDEX "_announcements_v_rels_parent_idx" ON "_announcements_v_rels" USING btree ("parent_id");
  CREATE INDEX "_announcements_v_rels_path_idx" ON "_announcements_v_rels" USING btree ("path");
  CREATE INDEX "_announcements_v_rels_users_id_idx" ON "_announcements_v_rels" USING btree ("users_id");
  CREATE INDEX "funding_sources_updated_at_idx" ON "funding_sources" USING btree ("updated_at");
  CREATE INDEX "funding_sources_created_at_idx" ON "funding_sources" USING btree ("created_at");
  CREATE UNIQUE INDEX "funding_sources_locales_locale_parent_id_unique" ON "funding_sources_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "funding_sources_locales_parent_id_idx" ON "funding_sources_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "financial_years_label_idx" ON "financial_years" USING btree ("label");
  CREATE INDEX "financial_years_updated_at_idx" ON "financial_years" USING btree ("updated_at");
  CREATE INDEX "financial_years_created_at_idx" ON "financial_years" USING btree ("created_at");
  CREATE UNIQUE INDEX "development_texts_locales_locale_parent_id_unique" ON "development_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "development_texts_locales_parent_id_idx" ON "development_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "meeting_texts_locales_locale_parent_id_unique" ON "meeting_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "meeting_texts_locales_parent_id_idx" ON "meeting_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "announcement_texts_locales_locale_parent_id_unique" ON "announcement_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "announcement_texts_locales_parent_id_idx" ON "announcement_texts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "dashboard_texts_locales_locale_parent_id_unique" ON "dashboard_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "dashboard_texts_locales_parent_id_idx" ON "dashboard_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_development_projects_fk" FOREIGN KEY ("development_projects_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_project_updates_fk" FOREIGN KEY ("project_updates_id") REFERENCES "public"."project_updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_documents_fk" FOREIGN KEY ("documents_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fund_transactions_fk" FOREIGN KEY ("fund_transactions_id") REFERENCES "public"."fund_transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_meetings_fk" FOREIGN KEY ("meetings_id") REFERENCES "public"."meetings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_meeting_resolutions_fk" FOREIGN KEY ("meeting_resolutions_id") REFERENCES "public"."meeting_resolutions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_announcements_fk" FOREIGN KEY ("announcements_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_funding_sources_fk" FOREIGN KEY ("funding_sources_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_financial_years_fk" FOREIGN KEY ("financial_years_id") REFERENCES "public"."financial_years"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_development_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("development_projects_id");
  CREATE INDEX "payload_locked_documents_rels_project_updates_id_idx" ON "payload_locked_documents_rels" USING btree ("project_updates_id");
  CREATE INDEX "payload_locked_documents_rels_documents_id_idx" ON "payload_locked_documents_rels" USING btree ("documents_id");
  CREATE INDEX "payload_locked_documents_rels_fund_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("fund_transactions_id");
  CREATE INDEX "payload_locked_documents_rels_meetings_id_idx" ON "payload_locked_documents_rels" USING btree ("meetings_id");
  CREATE INDEX "payload_locked_documents_rels_meeting_resolutions_id_idx" ON "payload_locked_documents_rels" USING btree ("meeting_resolutions_id");
  CREATE INDEX "payload_locked_documents_rels_announcements_id_idx" ON "payload_locked_documents_rels" USING btree ("announcements_id");
  CREATE INDEX "payload_locked_documents_rels_funding_sources_id_idx" ON "payload_locked_documents_rels" USING btree ("funding_sources_id");
  CREATE INDEX "payload_locked_documents_rels_financial_years_id_idx" ON "payload_locked_documents_rels" USING btree ("financial_years_id");`)
}

/**
 * Rollback: only for a database with no Phase 3 data yet (it drops the Phase 3 tables). Once
 * projects, financial entries, meetings, announcements or documents exist, recover from the Neon
 * backup branch instead.
 */
export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "development_projects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_projects_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_projects_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_development_projects_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_development_projects_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_development_projects_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "project_updates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "project_updates_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "project_updates_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "documents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "documents_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fund_transactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fund_transactions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meetings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meetings_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meetings_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_meetings_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_meetings_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_meetings_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meeting_resolutions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meeting_resolutions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meeting_resolutions_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcements_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_announcements_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funding_sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funding_sources_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_years" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meeting_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meeting_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcement_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "announcement_texts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dashboard_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dashboard_texts_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "development_projects" CASCADE;
  DROP TABLE "development_projects_locales" CASCADE;
  DROP TABLE "development_projects_rels" CASCADE;
  DROP TABLE "_development_projects_v" CASCADE;
  DROP TABLE "_development_projects_v_locales" CASCADE;
  DROP TABLE "_development_projects_v_rels" CASCADE;
  DROP TABLE "project_updates" CASCADE;
  DROP TABLE "project_updates_locales" CASCADE;
  DROP TABLE "project_updates_rels" CASCADE;
  DROP TABLE "documents" CASCADE;
  DROP TABLE "documents_locales" CASCADE;
  DROP TABLE "fund_transactions" CASCADE;
  DROP TABLE "fund_transactions_locales" CASCADE;
  DROP TABLE "meetings" CASCADE;
  DROP TABLE "meetings_locales" CASCADE;
  DROP TABLE "meetings_rels" CASCADE;
  DROP TABLE "_meetings_v" CASCADE;
  DROP TABLE "_meetings_v_locales" CASCADE;
  DROP TABLE "_meetings_v_rels" CASCADE;
  DROP TABLE "meeting_resolutions" CASCADE;
  DROP TABLE "meeting_resolutions_locales" CASCADE;
  DROP TABLE "meeting_resolutions_rels" CASCADE;
  DROP TABLE "announcements" CASCADE;
  DROP TABLE "announcements_locales" CASCADE;
  DROP TABLE "announcements_rels" CASCADE;
  DROP TABLE "_announcements_v" CASCADE;
  DROP TABLE "_announcements_v_locales" CASCADE;
  DROP TABLE "_announcements_v_rels" CASCADE;
  DROP TABLE "funding_sources" CASCADE;
  DROP TABLE "funding_sources_locales" CASCADE;
  DROP TABLE "financial_years" CASCADE;
  DROP TABLE "development_texts" CASCADE;
  DROP TABLE "development_texts_locales" CASCADE;
  DROP TABLE "meeting_texts" CASCADE;
  DROP TABLE "meeting_texts_locales" CASCADE;
  DROP TABLE "announcement_texts" CASCADE;
  DROP TABLE "announcement_texts_locales" CASCADE;
  DROP TABLE "dashboard_texts" CASCADE;
  DROP TABLE "dashboard_texts_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_development_projects_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_project_updates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_documents_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_fund_transactions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_meetings_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_meeting_resolutions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_announcements_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_funding_sources_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_financial_years_fk";
  
  ALTER TABLE "pages_blocks_category_map_groups" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum_pages_blocks_category_map_groups";
  CREATE TYPE "public"."enum_pages_blocks_category_map_groups" AS ENUM('temples', 'education', 'healthcare', 'public', 'other');
  ALTER TABLE "pages_blocks_category_map_groups" ALTER COLUMN "value" SET DATA TYPE "public"."enum_pages_blocks_category_map_groups" USING "value"::"public"."enum_pages_blocks_category_map_groups";
  ALTER TABLE "_pages_v_blocks_category_map_groups" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "public"."enum__pages_v_blocks_category_map_groups";
  CREATE TYPE "public"."enum__pages_v_blocks_category_map_groups" AS ENUM('temples', 'education', 'healthcare', 'public', 'other');
  ALTER TABLE "_pages_v_blocks_category_map_groups" ALTER COLUMN "value" SET DATA TYPE "public"."enum__pages_v_blocks_category_map_groups" USING "value"::"public"."enum__pages_v_blocks_category_map_groups";
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_action";
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('article.created', 'article.edited', 'article.published', 'article.unpublished', 'article.deleted', 'article.restored', 'article.purged', 'external.imported', 'external.approved', 'external.rejected', 'source.enabled', 'source.disabled', 'sync.started', 'sync.completed', 'record.created', 'record.edited', 'record.published', 'record.unpublished', 'record.deleted', 'media.uploaded', 'media.edited', 'media.deleted', 'account.created', 'account.invited', 'account.invitation_accepted', 'account.updated', 'account.role_changed', 'account.permissions_changed', 'account.status_changed', 'account.expiry_changed', 'account.deleted', 'account.sessions_revoked', 'resident.registered', 'resident.registration_duplicate', 'resident.verified', 'resident.profile_updated', 'resident.status_changed', 'resident.email_change_requested', 'resident.email_changed', 'resident.deletion_requested', 'resident.deletion_cancelled', 'resident.deletion_approved', 'resident.deletion_rejected', 'auth.login', 'auth.logout', 'auth.login_failed', 'auth.password_reset_requested', 'auth.password_reset_unknown', 'auth.password_changed', 'users.exported', 'submission.created', 'submission.status_changed', 'submission.assigned', 'submission.updated', 'submission.replied', 'submission.info_provided', 'submission.note_added', 'submission.reopened', 'submission.withdrawn', 'submission.rated', 'submission.deleted', 'submission.update_deleted', 'submission.overdue_flagged', 'suggestion.reviewed', 'submission.anonymised', 'notifications.cleaned');
  ALTER TABLE "audit_log" ALTER COLUMN "action" SET DATA TYPE "public"."enum_audit_log_action" USING "action"::"public"."enum_audit_log_action";
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_audit_log_module";
  CREATE TYPE "public"."enum_audit_log_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'media', 'accounts', 'residents', 'auth', 'exports', 'feedback', 'project-suggestions', 'complaints', 'suggestions');
  ALTER TABLE "audit_log" ALTER COLUMN "module" SET DATA TYPE "public"."enum_audit_log_module" USING "module"::"public"."enum_audit_log_module";
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions_module";
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints');
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_users_permissions_module" USING "module"::"public"."enum_users_permissions_module";
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_query_presets_related_collection";
  CREATE TYPE "public"."enum_payload_query_presets_related_collection" AS ENUM('news', 'resident-submissions', 'users', 'residents');
  ALTER TABLE "payload_query_presets" ALTER COLUMN "related_collection" SET DATA TYPE "public"."enum_payload_query_presets_related_collection" USING "related_collection"::"public"."enum_payload_query_presets_related_collection";
  DROP INDEX "payload_locked_documents_rels_development_projects_id_idx";
  DROP INDEX "payload_locked_documents_rels_project_updates_id_idx";
  DROP INDEX "payload_locked_documents_rels_documents_id_idx";
  DROP INDEX "payload_locked_documents_rels_fund_transactions_id_idx";
  DROP INDEX "payload_locked_documents_rels_meetings_id_idx";
  DROP INDEX "payload_locked_documents_rels_meeting_resolutions_id_idx";
  DROP INDEX "payload_locked_documents_rels_announcements_id_idx";
  DROP INDEX "payload_locked_documents_rels_funding_sources_id_idx";
  DROP INDEX "payload_locked_documents_rels_financial_years_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "development_projects_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "project_updates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "documents_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fund_transactions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "meetings_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "meeting_resolutions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "announcements_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "funding_sources_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "financial_years_id";
  DROP TYPE "public"."enum_development_projects_category";
  DROP TYPE "public"."enum_development_projects_project_status";
  DROP TYPE "public"."enum_development_projects_status";
  DROP TYPE "public"."enum__development_projects_v_version_category";
  DROP TYPE "public"."enum__development_projects_v_version_status";
  DROP TYPE "public"."enum__development_projects_v_published_locale";
  DROP TYPE "public"."enum_project_updates_visibility";
  DROP TYPE "public"."enum_documents_kind";
  DROP TYPE "public"."enum_documents_visibility";
  DROP TYPE "public"."enum_fund_transactions_type";
  DROP TYPE "public"."enum_fund_transactions_approval_status";
  DROP TYPE "public"."enum_fund_transactions_reversed_type";
  DROP TYPE "public"."enum_meetings_type";
  DROP TYPE "public"."enum_meetings_meeting_status";
  DROP TYPE "public"."enum_meetings_minutes_status";
  DROP TYPE "public"."enum_meetings_status";
  DROP TYPE "public"."enum__meetings_v_version_type";
  DROP TYPE "public"."enum__meetings_v_version_minutes_status";
  DROP TYPE "public"."enum__meetings_v_version_status";
  DROP TYPE "public"."enum__meetings_v_published_locale";
  DROP TYPE "public"."enum_meeting_resolutions_decision";
  DROP TYPE "public"."enum_announcements_category";
  DROP TYPE "public"."enum_announcements_issued_by_role";
  DROP TYPE "public"."enum_announcements_status";
  DROP TYPE "public"."enum__announcements_v_version_category";
  DROP TYPE "public"."enum__announcements_v_version_issued_by_role";
  DROP TYPE "public"."enum__announcements_v_version_status";
  DROP TYPE "public"."enum__announcements_v_published_locale";
  DROP TYPE "public"."enum_funding_sources_type";
  DROP TYPE "public"."enum_financial_years_status";`)
}
