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
  CREATE TYPE "public"."enum_documents_kind" AS ENUM('sanction', 'estimate', 'work_order', 'bill', 'progress_report', 'completion_report', 'other');
  CREATE TYPE "public"."enum_documents_visibility" AS ENUM('internal', 'public');
  CREATE TYPE "public"."enum_funding_sources_type" AS ENUM('central', 'state', 'own', 'grant', 'other');
  CREATE TYPE "public"."enum_financial_years_status" AS ENUM('open', 'closed');
  ALTER TYPE "public"."enum_pages_blocks_category_map_groups" ADD VALUE 'development';
  ALTER TYPE "public"."enum__pages_v_blocks_category_map_groups" ADD VALUE 'development';
  ALTER TYPE "public"."enum_audit_log_module" ADD VALUE 'development-projects';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'development-projects';
  ALTER TYPE "public"."enum_payload_query_presets_related_collection" ADD VALUE 'development-projects' BEFORE 'users';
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
  	"project_id" integer NOT NULL,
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
  	"notices_project_approved" varchar,
  	"notices_project_completed" varchar,
  	"notices_project_message" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "development_projects_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "project_updates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "documents_id" integer;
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
  ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "documents_locales" ADD CONSTRAINT "documents_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "funding_sources_locales" ADD CONSTRAINT "funding_sources_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "development_texts_locales" ADD CONSTRAINT "development_texts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."development_texts"("id") ON DELETE cascade ON UPDATE no action;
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
  CREATE INDEX "documents_uploaded_by_idx" ON "documents" USING btree ("uploaded_by_id");
  CREATE INDEX "documents_updated_at_idx" ON "documents" USING btree ("updated_at");
  CREATE INDEX "documents_created_at_idx" ON "documents" USING btree ("created_at");
  CREATE UNIQUE INDEX "documents_filename_idx" ON "documents" USING btree ("filename");
  CREATE UNIQUE INDEX "documents_locales_locale_parent_id_unique" ON "documents_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "documents_locales_parent_id_idx" ON "documents_locales" USING btree ("_parent_id");
  CREATE INDEX "funding_sources_updated_at_idx" ON "funding_sources" USING btree ("updated_at");
  CREATE INDEX "funding_sources_created_at_idx" ON "funding_sources" USING btree ("created_at");
  CREATE UNIQUE INDEX "funding_sources_locales_locale_parent_id_unique" ON "funding_sources_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "funding_sources_locales_parent_id_idx" ON "funding_sources_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "financial_years_label_idx" ON "financial_years" USING btree ("label");
  CREATE INDEX "financial_years_updated_at_idx" ON "financial_years" USING btree ("updated_at");
  CREATE INDEX "financial_years_created_at_idx" ON "financial_years" USING btree ("created_at");
  CREATE UNIQUE INDEX "development_texts_locales_locale_parent_id_unique" ON "development_texts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "development_texts_locales_parent_id_idx" ON "development_texts_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_development_projects_fk" FOREIGN KEY ("development_projects_id") REFERENCES "public"."development_projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_project_updates_fk" FOREIGN KEY ("project_updates_id") REFERENCES "public"."project_updates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_documents_fk" FOREIGN KEY ("documents_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_funding_sources_fk" FOREIGN KEY ("funding_sources_id") REFERENCES "public"."funding_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_financial_years_fk" FOREIGN KEY ("financial_years_id") REFERENCES "public"."financial_years"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_development_projects_id_idx" ON "payload_locked_documents_rels" USING btree ("development_projects_id");
  CREATE INDEX "payload_locked_documents_rels_project_updates_id_idx" ON "payload_locked_documents_rels" USING btree ("project_updates_id");
  CREATE INDEX "payload_locked_documents_rels_documents_id_idx" ON "payload_locked_documents_rels" USING btree ("documents_id");
  CREATE INDEX "payload_locked_documents_rels_funding_sources_id_idx" ON "payload_locked_documents_rels" USING btree ("funding_sources_id");
  CREATE INDEX "payload_locked_documents_rels_financial_years_id_idx" ON "payload_locked_documents_rels" USING btree ("financial_years_id");`)
}

/**
 * Rollback: only for a database with no Phase 3 data yet (it drops the Phase 3 tables). Once
 * projects or documents exist, recover from the Neon backup branch instead.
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
  ALTER TABLE "funding_sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "funding_sources_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "financial_years" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "development_texts_locales" DISABLE ROW LEVEL SECURITY;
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
  DROP TABLE "funding_sources" CASCADE;
  DROP TABLE "funding_sources_locales" CASCADE;
  DROP TABLE "financial_years" CASCADE;
  DROP TABLE "development_texts" CASCADE;
  DROP TABLE "development_texts_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_development_projects_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_project_updates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_documents_fk";
  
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
  DROP INDEX "payload_locked_documents_rels_funding_sources_id_idx";
  DROP INDEX "payload_locked_documents_rels_financial_years_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "development_projects_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "project_updates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "documents_id";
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
  DROP TYPE "public"."enum_funding_sources_type";
  DROP TYPE "public"."enum_financial_years_status";`)
}
