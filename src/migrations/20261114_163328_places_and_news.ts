import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_blocks_page_hero_breadcrumb_parent_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_category_intro_stats_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  CREATE TYPE "public"."enum_pages_blocks_category_intro_stats_figure" AS ENUM('governmentSchools', 'privateSchools', 'colleges', 'governmentHospitals', 'privateHospitalsAndClinics');
  CREATE TYPE "public"."enum_pages_blocks_category_intro_stats_figure_style" AS ENUM('approx', 'moreThan', 'exact');
  CREATE TYPE "public"."enum_pages_blocks_category_intro_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_category_cards_cards_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  CREATE TYPE "public"."enum_pages_blocks_category_cards_cards_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_featured_places_view_all_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_place_directory_categories" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  CREATE TYPE "public"."enum_dir_cat_filter_cats" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  CREATE TYPE "public"."enum_pages_blocks_place_directory_source" AS ENUM('places', 'facilities');
  CREATE TYPE "public"."enum_pages_blocks_category_map_groups" AS ENUM('temples', 'education', 'healthcare', 'public', 'other');
  CREATE TYPE "public"."enum_pages_blocks_category_map_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_blocks_suggest_box_section" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'other');
  CREATE TYPE "public"."enum__pages_v_blocks_page_hero_breadcrumb_parent_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  CREATE TYPE "public"."enum__pages_v_blocks_category_intro_stats_figure" AS ENUM('governmentSchools', 'privateSchools', 'colleges', 'governmentHospitals', 'privateHospitalsAndClinics');
  CREATE TYPE "public"."enum__pages_v_blocks_category_intro_stats_figure_style" AS ENUM('approx', 'moreThan', 'exact');
  CREATE TYPE "public"."enum__pages_v_blocks_category_intro_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'community', 'heritage', 'location');
  CREATE TYPE "public"."enum__pages_v_blocks_category_cards_cards_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_featured_places_view_all_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_place_directory_categories" AS ENUM('temple', 'historical', 'landmark', 'public', 'government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility', 'government-office', 'other-service');
  CREATE TYPE "public"."enum__pages_v_blocks_place_directory_source" AS ENUM('places', 'facilities');
  CREATE TYPE "public"."enum__pages_v_blocks_category_map_groups" AS ENUM('temples', 'education', 'healthcare', 'public', 'other');
  CREATE TYPE "public"."enum__pages_v_blocks_category_map_cta_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_blocks_suggest_box_section" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'other');
  CREATE TYPE "public"."enum_news_news_origin" AS ENUM('reporter', 'admin', 'external_api', 'official_rss');
  CREATE TYPE "public"."enum_news_source_type" AS ENUM('nirna-reporter', 'official-announcement', 'external-news', 'government-rss');
  CREATE TYPE "public"."enum_news_source_permission_status" AS ENUM('unknown', 'headline-link', 'summary', 'full', 'not-permitted');
  CREATE TYPE "public"."enum_news_original_language" AS ENUM('kn', 'en', 'hi', 'other');
  CREATE TYPE "public"."enum_news_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  CREATE TYPE "public"."enum_news_coverage_location" AS ENUM('nirna', 'bidar', 'karnataka', 'india');
  CREATE TYPE "public"."enum_news_created_by_source" AS ENUM('reporter-dashboard', 'admin', 'sync');
  CREATE TYPE "public"."enum__news_v_version_news_origin" AS ENUM('reporter', 'admin', 'external_api', 'official_rss');
  CREATE TYPE "public"."enum__news_v_version_source_type" AS ENUM('nirna-reporter', 'official-announcement', 'external-news', 'government-rss');
  CREATE TYPE "public"."enum__news_v_version_source_permission_status" AS ENUM('unknown', 'headline-link', 'summary', 'full', 'not-permitted');
  CREATE TYPE "public"."enum__news_v_version_original_language" AS ENUM('kn', 'en', 'hi', 'other');
  CREATE TYPE "public"."enum__news_v_version_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  CREATE TYPE "public"."enum__news_v_version_coverage_location" AS ENUM('nirna', 'bidar', 'karnataka', 'india');
  CREATE TYPE "public"."enum__news_v_version_created_by_source" AS ENUM('reporter-dashboard', 'admin', 'sync');
  CREATE TYPE "public"."enum_news_sources_queries_coverage_location" AS ENUM('nirna', 'bidar', 'karnataka', 'india');
  CREATE TYPE "public"."enum_news_sources_coverage_locations" AS ENUM('nirna', 'bidar', 'karnataka', 'india');
  CREATE TYPE "public"."enum_news_sources_provider" AS ENUM('gnews', 'rss');
  CREATE TYPE "public"."enum_news_sources_default_category" AS ENUM('village', 'education', 'healthcare', 'development', 'government', 'culture', 'sports', 'other');
  CREATE TYPE "public"."enum_news_sources_source_language" AS ENUM('kn', 'en', 'hi', 'other');
  CREATE TYPE "public"."enum_news_sources_trust_level" AS ENUM('official', 'trusted', 'standard');
  CREATE TYPE "public"."enum_news_sources_content_usage" AS ENUM('unknown', 'headline-link', 'summary', 'full', 'not-permitted');
  CREATE TYPE "public"."enum_news_sync_logs_trigger" AS ENUM('schedule', 'manual');
  CREATE TYPE "public"."enum_news_sync_logs_status" AS ENUM('running', 'success', 'partial', 'failed', 'skipped');
  CREATE TYPE "public"."enum_audit_log_action" AS ENUM('article.created', 'article.edited', 'article.published', 'article.unpublished', 'article.deleted', 'article.restored', 'article.purged', 'external.imported', 'external.approved', 'external.rejected', 'source.enabled', 'source.disabled', 'sync.started', 'sync.completed');
  CREATE TYPE "public"."enum_audit_log_actor_type" AS ENUM('user', 'system');
  CREATE TYPE "public"."enum_content_submissions_kind" AS ENUM('new', 'correction');
  CREATE TYPE "public"."enum_content_submissions_section" AS ENUM('temples', 'education', 'healthcare', 'facilities', 'other');
  CREATE TYPE "public"."enum_content_submissions_language" AS ENUM('kn', 'en');
  CREATE TYPE "public"."enum_content_submissions_status" AS ENUM('new', 'in-review', 'accepted', 'rejected');
  CREATE TYPE "public"."enum_users_coverage_location" AS ENUM('nirna', 'bidar', 'karnataka', 'india', 'all');
  CREATE TYPE "public"."enum_header_nav_items_children_link_type" AS ENUM('reference', 'custom');
  ALTER TYPE "public"."enum_facilities_category" ADD VALUE 'government-office';
  ALTER TYPE "public"."enum_facilities_category" ADD VALUE 'other-service';
  ALTER TYPE "public"."enum__facilities_v_version_category" ADD VALUE 'government-office';
  ALTER TYPE "public"."enum__facilities_v_version_category" ADD VALUE 'other-service';
  ALTER TYPE "public"."enum_news_status" ADD VALUE 'unpublished';
  ALTER TYPE "public"."enum_news_status" ADD VALUE 'pending-review';
  ALTER TYPE "public"."enum_news_status" ADD VALUE 'deleted';
  ALTER TYPE "public"."enum_news_status" ADD VALUE 'archived';
  ALTER TYPE "public"."enum__news_v_version_status" ADD VALUE 'unpublished';
  ALTER TYPE "public"."enum__news_v_version_status" ADD VALUE 'pending-review';
  ALTER TYPE "public"."enum__news_v_version_status" ADD VALUE 'deleted';
  ALTER TYPE "public"."enum__news_v_version_status" ADD VALUE 'archived';
  ALTER TYPE "public"."enum_users_role" ADD VALUE 'reporter' BEFORE 'resident';
  CREATE TABLE "pages_blocks_category_intro_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_pages_blocks_category_intro_stats_icon" DEFAULT 'temples',
  	"value" varchar,
  	"figure" "enum_pages_blocks_category_intro_stats_figure",
  	"figure_style" "enum_pages_blocks_category_intro_stats_figure_style" DEFAULT 'approx'
  );
  
  CREATE TABLE "pages_blocks_category_intro_stats_locales" (
  	"label" varchar,
  	"sublabel" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category_intro" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"cta_type" "enum_pages_blocks_category_intro_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_category_intro_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_pages_blocks_category_cards_cards_icon" DEFAULT 'temples',
  	"image_id" integer,
  	"cta_type" "enum_pages_blocks_category_cards_cards_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar
  );
  
  CREATE TABLE "pages_blocks_category_cards_cards_locales" (
  	"title" varchar,
  	"description" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_category_cards_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_featured_places" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"view_all_type" "enum_pages_blocks_featured_places_view_all_type" DEFAULT 'reference',
  	"view_all_new_tab" boolean,
  	"view_all_url" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_featured_places_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"empty_text" varchar,
  	"view_all_label" varchar,
  	"temples_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"public_label" varchar,
  	"other_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_place_directory_categories" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_pages_blocks_place_directory_categories",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "dir_cat_filter_cats" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_dir_cat_filter_cats",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "dir_cat_filters" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "dir_cat_filters_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_place_directory" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"source" "enum_pages_blocks_place_directory_source" DEFAULT 'places',
  	"show_services" boolean,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_place_directory_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"all_label" varchar,
  	"major_label" varchar,
  	"other_label" varchar,
  	"location_label" varchar,
  	"search_placeholder" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"view_details_label" varchar,
  	"detail_about_heading" varchar,
  	"detail_history_heading" varchar,
  	"detail_significance_heading" varchar,
  	"detail_festivals_heading" varchar,
  	"detail_gallery_heading" varchar,
  	"detail_related_heading" varchar,
  	"detail_location_heading" varchar,
  	"detail_address_label" varchar,
  	"detail_contact_heading" varchar,
  	"detail_phone_label" varchar,
  	"detail_email_label" varchar,
  	"detail_directions_label" varchar,
  	"detail_last_reviewed_label" varchar,
  	"detail_unverified_note" varchar,
  	"detail_programmes_heading" varchar,
  	"detail_services_heading" varchar,
  	"detail_opening_hours_label" varchar,
  	"detail_back_label" varchar,
  	"detail_view_on_map_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category_map_groups" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_pages_blocks_category_map_groups",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "pages_blocks_category_map" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"list_limit" numeric DEFAULT 5,
  	"cta_type" "enum_pages_blocks_category_map_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_category_map_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"empty_text" varchar,
  	"view_details_label" varchar,
  	"directions_label" varchar,
  	"near_me_label" varchar,
  	"you_are_here_label" varchar,
  	"near_me_note" varchar,
  	"near_me_error_text" varchar,
  	"cta_label" varchar,
  	"temples_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"public_label" varchar,
  	"other_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_suggest_box" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"section" "enum_pages_blocks_suggest_box_section" DEFAULT 'other',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_suggest_box_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"open_label" varchar,
  	"close_label" varchar,
  	"form_kind_label" varchar,
  	"form_kind_new_label" varchar,
  	"form_kind_correction_label" varchar,
  	"form_place_name_label" varchar,
  	"form_location_label" varchar,
  	"form_details_label" varchar,
  	"form_details_help" varchar,
  	"form_submitter_name_label" varchar,
  	"form_contact_label" varchar,
  	"form_optional_label" varchar,
  	"form_submit_label" varchar,
  	"form_sending_label" varchar,
  	"form_privacy_note" varchar,
  	"form_success_text" varchar,
  	"form_invalid_text" varchar,
  	"form_rate_limit_text" varchar,
  	"form_error_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_news_portal" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"page_size" numeric DEFAULT 9,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_news_portal_locales" (
  	"search_label" varchar,
  	"search_placeholder" varchar,
  	"search_button" varchar,
  	"clear_label" varchar,
  	"results_for" varchar,
  	"all_locations_label" varchar,
  	"nirna_label" varchar,
  	"bidar_label" varchar,
  	"karnataka_label" varchar,
  	"india_label" varchar,
  	"all_categories_label" varchar,
  	"village_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"development_label" varchar,
  	"government_label" varchar,
  	"culture_label" varchar,
  	"sports_label" varchar,
  	"other_label" varchar,
  	"featured_heading" varchar,
  	"latest_heading" varchar,
  	"announcements_heading" varchar,
  	"announcements_empty_text" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"read_more_label" varchar,
  	"nirna_badge" varchar,
  	"external_badge" varchar,
  	"previous_label" varchar,
  	"next_label" varchar,
  	"page_label" varchar,
  	"article_by_label" varchar,
  	"article_published_label" varchar,
  	"article_updated_label" varchar,
  	"article_image_credit_label" varchar,
  	"article_source_label" varchar,
  	"article_read_original_label" varchar,
  	"article_original_published_label" varchar,
  	"article_external_note" varchar,
  	"article_share_label" varchar,
  	"article_copy_link_label" varchar,
  	"article_copied_label" varchar,
  	"article_whatsapp_label" varchar,
  	"article_related_heading" varchar,
  	"article_back_label" varchar,
  	"article_unavailable_title" varchar,
  	"article_read_in_other_label" varchar,
  	"article_unavailable_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_upcoming_events" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_upcoming_events_locales" (
  	"heading" varchar,
  	"empty_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_intro_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__pages_v_blocks_category_intro_stats_icon" DEFAULT 'temples',
  	"value" varchar,
  	"figure" "enum__pages_v_blocks_category_intro_stats_figure",
  	"figure_style" "enum__pages_v_blocks_category_intro_stats_figure_style" DEFAULT 'approx',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_intro_stats_locales" (
  	"label" varchar,
  	"sublabel" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_intro" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"cta_type" "enum__pages_v_blocks_category_intro_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_intro_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_cards_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__pages_v_blocks_category_cards_cards_icon" DEFAULT 'temples',
  	"image_id" integer,
  	"cta_type" "enum__pages_v_blocks_category_cards_cards_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_cards_cards_locales" (
  	"title" varchar,
  	"description" varchar,
  	"cta_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_cards_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_featured_places" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"view_all_type" "enum__pages_v_blocks_featured_places_view_all_type" DEFAULT 'reference',
  	"view_all_new_tab" boolean,
  	"view_all_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_featured_places_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"empty_text" varchar,
  	"view_all_label" varchar,
  	"temples_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"public_label" varchar,
  	"other_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_place_directory_categories" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__pages_v_blocks_place_directory_categories",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_dir_cat_filter_cats_v" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_dir_cat_filter_cats",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_dir_cat_filters_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_dir_cat_filters_v_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_place_directory" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"source" "enum__pages_v_blocks_place_directory_source" DEFAULT 'places',
  	"show_services" boolean,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_place_directory_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"all_label" varchar,
  	"major_label" varchar,
  	"other_label" varchar,
  	"location_label" varchar,
  	"search_placeholder" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"view_details_label" varchar,
  	"detail_about_heading" varchar,
  	"detail_history_heading" varchar,
  	"detail_significance_heading" varchar,
  	"detail_festivals_heading" varchar,
  	"detail_gallery_heading" varchar,
  	"detail_related_heading" varchar,
  	"detail_location_heading" varchar,
  	"detail_address_label" varchar,
  	"detail_contact_heading" varchar,
  	"detail_phone_label" varchar,
  	"detail_email_label" varchar,
  	"detail_directions_label" varchar,
  	"detail_last_reviewed_label" varchar,
  	"detail_unverified_note" varchar,
  	"detail_programmes_heading" varchar,
  	"detail_services_heading" varchar,
  	"detail_opening_hours_label" varchar,
  	"detail_back_label" varchar,
  	"detail_view_on_map_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_map_groups" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__pages_v_blocks_category_map_groups",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_category_map" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"list_limit" numeric DEFAULT 5,
  	"cta_type" "enum__pages_v_blocks_category_map_cta_type" DEFAULT 'reference',
  	"cta_new_tab" boolean,
  	"cta_url" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_category_map_locales" (
  	"heading" varchar,
  	"subheading" varchar,
  	"empty_text" varchar,
  	"view_details_label" varchar,
  	"directions_label" varchar,
  	"near_me_label" varchar,
  	"you_are_here_label" varchar,
  	"near_me_note" varchar,
  	"near_me_error_text" varchar,
  	"cta_label" varchar,
  	"temples_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"public_label" varchar,
  	"other_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_suggest_box" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"section" "enum__pages_v_blocks_suggest_box_section" DEFAULT 'other',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_suggest_box_locales" (
  	"heading" varchar,
  	"text" varchar,
  	"open_label" varchar,
  	"close_label" varchar,
  	"form_kind_label" varchar,
  	"form_kind_new_label" varchar,
  	"form_kind_correction_label" varchar,
  	"form_place_name_label" varchar,
  	"form_location_label" varchar,
  	"form_details_label" varchar,
  	"form_details_help" varchar,
  	"form_submitter_name_label" varchar,
  	"form_contact_label" varchar,
  	"form_optional_label" varchar,
  	"form_submit_label" varchar,
  	"form_sending_label" varchar,
  	"form_privacy_note" varchar,
  	"form_success_text" varchar,
  	"form_invalid_text" varchar,
  	"form_rate_limit_text" varchar,
  	"form_error_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_news_portal" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"page_size" numeric DEFAULT 9,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_news_portal_locales" (
  	"search_label" varchar,
  	"search_placeholder" varchar,
  	"search_button" varchar,
  	"clear_label" varchar,
  	"results_for" varchar,
  	"all_locations_label" varchar,
  	"nirna_label" varchar,
  	"bidar_label" varchar,
  	"karnataka_label" varchar,
  	"india_label" varchar,
  	"all_categories_label" varchar,
  	"village_label" varchar,
  	"education_label" varchar,
  	"healthcare_label" varchar,
  	"development_label" varchar,
  	"government_label" varchar,
  	"culture_label" varchar,
  	"sports_label" varchar,
  	"other_label" varchar,
  	"featured_heading" varchar,
  	"latest_heading" varchar,
  	"announcements_heading" varchar,
  	"announcements_empty_text" varchar,
  	"empty_text" varchar,
  	"no_results_text" varchar,
  	"read_more_label" varchar,
  	"nirna_badge" varchar,
  	"external_badge" varchar,
  	"previous_label" varchar,
  	"next_label" varchar,
  	"page_label" varchar,
  	"article_by_label" varchar,
  	"article_published_label" varchar,
  	"article_updated_label" varchar,
  	"article_image_credit_label" varchar,
  	"article_source_label" varchar,
  	"article_read_original_label" varchar,
  	"article_original_published_label" varchar,
  	"article_external_note" varchar,
  	"article_share_label" varchar,
  	"article_copy_link_label" varchar,
  	"article_copied_label" varchar,
  	"article_whatsapp_label" varchar,
  	"article_related_heading" varchar,
  	"article_back_label" varchar,
  	"article_unavailable_title" varchar,
  	"article_read_in_other_label" varchar,
  	"article_unavailable_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_upcoming_events" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"limit" numeric DEFAULT 4,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_upcoming_events_locales" (
  	"heading" varchar,
  	"empty_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "facilities_programmes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "facilities_programmes_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_facilities_v_version_programmes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_facilities_v_version_programmes_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "news_sources_queries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"query" varchar,
  	"coverage_location" "enum_news_sources_queries_coverage_location"
  );
  
  CREATE TABLE "news_sources_coverage_locations" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_news_sources_coverage_locations",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "news_sources" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"provider" "enum_news_sources_provider" NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"auto_publish" boolean DEFAULT false,
  	"feed_url" varchar,
  	"default_category" "enum_news_sources_default_category" DEFAULT 'other',
  	"source_language" "enum_news_sources_source_language",
  	"trust_level" "enum_news_sources_trust_level" DEFAULT 'standard' NOT NULL,
  	"content_usage" "enum_news_sources_content_usage" DEFAULT 'unknown' NOT NULL,
  	"allow_images" boolean DEFAULT false,
  	"attribution_text" varchar,
  	"terms_url" varchar,
  	"notes" varchar,
  	"last_sync_at" timestamp(3) with time zone,
  	"last_success_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "news_sync_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"summary" varchar,
  	"source_id" integer,
  	"trigger" "enum_news_sync_logs_trigger",
  	"status" "enum_news_sync_logs_status" DEFAULT 'running' NOT NULL,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"finished_at" timestamp(3) with time zone,
  	"fetched" numeric DEFAULT 0,
  	"imported" numeric DEFAULT 0,
  	"duplicates" numeric DEFAULT 0,
  	"published" numeric DEFAULT 0,
  	"held_for_review" numeric DEFAULT 0,
  	"excluded" numeric DEFAULT 0,
  	"errors" varchar,
  	"api_usage" varchar,
  	"run_lock" varchar,
  	"execution_id" varchar,
  	"lock_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "audit_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"action" "enum_audit_log_action" NOT NULL,
  	"actor_type" "enum_audit_log_actor_type" NOT NULL,
  	"actor_id" integer,
  	"actor_label" varchar,
  	"article_id" numeric,
  	"article_title" varchar,
  	"source_id" integer,
  	"result" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "content_submissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_content_submissions_kind" DEFAULT 'new' NOT NULL,
  	"section" "enum_content_submissions_section" NOT NULL,
  	"language" "enum_content_submissions_language",
  	"place_name" varchar NOT NULL,
  	"location" varchar,
  	"details" varchar NOT NULL,
  	"page_url" varchar,
  	"submitter_name" varchar,
  	"contact" varchar,
  	"status" "enum_content_submissions_status" DEFAULT 'new' NOT NULL,
  	"admin_notes" varchar,
  	"sender_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "header_nav_items_children" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_header_nav_items_children_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar
  );
  
  CREATE TABLE "header_nav_items_children_locales" (
  	"link_label" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "news" DROP CONSTRAINT "news_cover_image_id_media_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT "_news_v_version_cover_image_id_media_id_fk";
  
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::text;
  DROP TYPE "public"."enum_users_account_status";
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'inactive');
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::"public"."enum_users_account_status";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE "public"."enum_users_account_status" USING "account_status"::"public"."enum_users_account_status";
  DROP INDEX "news_cover_image_idx";
  DROP INDEX "news__status_idx";
  DROP INDEX "_news_v_version_version_cover_image_idx";
  DROP INDEX "_news_v_version_version__status_idx";
  DROP INDEX "_news_v_snapshot_idx";
  DROP INDEX "_news_v_published_locale_idx";
  DROP INDEX "_news_v_latest_idx";
  ALTER TABLE "news" ALTER COLUMN "slug" SET NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_slug" SET NOT NULL;
  ALTER TABLE "pages_blocks_page_hero" ADD COLUMN "breadcrumb_parent_type" "enum_pages_blocks_page_hero_breadcrumb_parent_type" DEFAULT 'reference';
  ALTER TABLE "pages_blocks_page_hero" ADD COLUMN "breadcrumb_parent_new_tab" boolean;
  ALTER TABLE "pages_blocks_page_hero" ADD COLUMN "breadcrumb_parent_url" varchar;
  ALTER TABLE "pages_blocks_page_hero_locales" ADD COLUMN "breadcrumb_parent_label" varchar;
  ALTER TABLE "_pages_v_blocks_page_hero" ADD COLUMN "breadcrumb_parent_type" "enum__pages_v_blocks_page_hero_breadcrumb_parent_type" DEFAULT 'reference';
  ALTER TABLE "_pages_v_blocks_page_hero" ADD COLUMN "breadcrumb_parent_new_tab" boolean;
  ALTER TABLE "_pages_v_blocks_page_hero" ADD COLUMN "breadcrumb_parent_url" varchar;
  ALTER TABLE "_pages_v_blocks_page_hero_locales" ADD COLUMN "breadcrumb_parent_label" varchar;
  ALTER TABLE "places" ADD COLUMN "featured_on_overview" boolean DEFAULT false;
  ALTER TABLE "places" ADD COLUMN "major" boolean DEFAULT false;
  ALTER TABLE "places" ADD COLUMN "contact_phone" varchar;
  ALTER TABLE "places" ADD COLUMN "contact_email" varchar;
  ALTER TABLE "places" ADD COLUMN "last_reviewed" timestamp(3) with time zone;
  ALTER TABLE "places_locales" ADD COLUMN "history" jsonb;
  ALTER TABLE "places_locales" ADD COLUMN "history_verified" boolean DEFAULT false;
  ALTER TABLE "places_locales" ADD COLUMN "significance" jsonb;
  ALTER TABLE "places_locales" ADD COLUMN "significance_verified" boolean DEFAULT false;
  ALTER TABLE "places_locales" ADD COLUMN "festivals" jsonb;
  ALTER TABLE "places_locales" ADD COLUMN "festivals_verified" boolean DEFAULT false;
  ALTER TABLE "places_locales" ADD COLUMN "locality" varchar;
  ALTER TABLE "_places_v" ADD COLUMN "version_featured_on_overview" boolean DEFAULT false;
  ALTER TABLE "_places_v" ADD COLUMN "version_major" boolean DEFAULT false;
  ALTER TABLE "_places_v" ADD COLUMN "version_contact_phone" varchar;
  ALTER TABLE "_places_v" ADD COLUMN "version_contact_email" varchar;
  ALTER TABLE "_places_v" ADD COLUMN "version_last_reviewed" timestamp(3) with time zone;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_history" jsonb;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_history_verified" boolean DEFAULT false;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_significance" jsonb;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_significance_verified" boolean DEFAULT false;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_festivals" jsonb;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_festivals_verified" boolean DEFAULT false;
  ALTER TABLE "_places_v_locales" ADD COLUMN "version_locality" varchar;
  ALTER TABLE "facilities" ADD COLUMN "featured" boolean DEFAULT false;
  ALTER TABLE "facilities" ADD COLUMN "last_reviewed" timestamp(3) with time zone;
  ALTER TABLE "facilities_locales" ADD COLUMN "locality" varchar;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_featured" boolean DEFAULT false;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_last_reviewed" timestamp(3) with time zone;
  ALTER TABLE "_facilities_v_locales" ADD COLUMN "version_locality" varchar;
  ALTER TABLE "news" ADD COLUMN "featured_image_id" integer;
  ALTER TABLE "news" ADD COLUMN "image_credit" varchar;
  ALTER TABLE "news" ADD COLUMN "news_origin" "enum_news_news_origin" DEFAULT 'admin' NOT NULL;
  ALTER TABLE "news" ADD COLUMN "source_type" "enum_news_source_type";
  ALTER TABLE "news" ADD COLUMN "source_name" varchar;
  ALTER TABLE "news" ADD COLUMN "source_url" varchar;
  ALTER TABLE "news" ADD COLUMN "original_article_url" varchar;
  ALTER TABLE "news" ADD COLUMN "external_source_id" integer;
  ALTER TABLE "news" ADD COLUMN "source_permission_status" "enum_news_source_permission_status" DEFAULT 'unknown';
  ALTER TABLE "news" ADD COLUMN "external_article_id" varchar;
  ALTER TABLE "news" ADD COLUMN "original_language" "enum_news_original_language";
  ALTER TABLE "news" ADD COLUMN "dedupe_key" varchar;
  ALTER TABLE "news" ADD COLUMN "original_published_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "imported_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "last_synced_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "review_note" varchar;
  ALTER TABLE "news" ADD COLUMN "status" "enum_news_status" DEFAULT 'draft' NOT NULL;
  ALTER TABLE "news" ADD COLUMN "category" "enum_news_category" DEFAULT 'village' NOT NULL;
  ALTER TABLE "news" ADD COLUMN "coverage_location" "enum_news_coverage_location" DEFAULT 'nirna' NOT NULL;
  ALTER TABLE "news" ADD COLUMN "featured" boolean DEFAULT false;
  ALTER TABLE "news" ADD COLUMN "show_as_announcement" boolean DEFAULT false;
  ALTER TABLE "news" ADD COLUMN "published_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "author_name" varchar;
  ALTER TABLE "news" ADD COLUMN "created_by_source" "enum_news_created_by_source";
  ALTER TABLE "news" ADD COLUMN "deleted_by_id" integer;
  ALTER TABLE "news" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "news_locales" ADD COLUMN "summary" varchar;
  ALTER TABLE "news_locales" ADD COLUMN "image_caption" varchar;
  ALTER TABLE "news_locales" ADD COLUMN "source_attribution" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_featured_image_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version_image_credit" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_news_origin" "enum__news_v_version_news_origin" DEFAULT 'admin' NOT NULL;
  ALTER TABLE "_news_v" ADD COLUMN "version_source_type" "enum__news_v_version_source_type";
  ALTER TABLE "_news_v" ADD COLUMN "version_source_name" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_source_url" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_original_article_url" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_external_source_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version_source_permission_status" "enum__news_v_version_source_permission_status" DEFAULT 'unknown';
  ALTER TABLE "_news_v" ADD COLUMN "version_external_article_id" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_original_language" "enum__news_v_version_original_language";
  ALTER TABLE "_news_v" ADD COLUMN "version_dedupe_key" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_original_published_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_imported_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_last_synced_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_review_note" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_status" "enum__news_v_version_status" DEFAULT 'draft' NOT NULL;
  ALTER TABLE "_news_v" ADD COLUMN "version_category" "enum__news_v_version_category" DEFAULT 'village' NOT NULL;
  ALTER TABLE "_news_v" ADD COLUMN "version_coverage_location" "enum__news_v_version_coverage_location" DEFAULT 'nirna' NOT NULL;
  ALTER TABLE "_news_v" ADD COLUMN "version_featured" boolean DEFAULT false;
  ALTER TABLE "_news_v" ADD COLUMN "version_show_as_announcement" boolean DEFAULT false;
  ALTER TABLE "_news_v" ADD COLUMN "version_published_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_author_name" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_created_by_source" "enum__news_v_version_created_by_source";
  ALTER TABLE "_news_v" ADD COLUMN "version_deleted_by_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_summary" varchar;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_image_caption" varchar;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_source_attribution" varchar;
  ALTER TABLE "media" ADD COLUMN "uploaded_by_id" integer;
  ALTER TABLE "users" ADD COLUMN "coverage_location" "enum_users_coverage_location";
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "news_sources_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "news_sync_logs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "audit_log_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "content_submissions_id" integer;
  ALTER TABLE "pages_blocks_category_intro_stats" ADD CONSTRAINT "pages_blocks_category_intro_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_intro_stats_locales" ADD CONSTRAINT "pages_blocks_category_intro_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_intro_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_intro" ADD CONSTRAINT "pages_blocks_category_intro_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_intro_locales" ADD CONSTRAINT "pages_blocks_category_intro_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_cards_cards" ADD CONSTRAINT "pages_blocks_category_cards_cards_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_cards_cards" ADD CONSTRAINT "pages_blocks_category_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_cards_cards_locales" ADD CONSTRAINT "pages_blocks_category_cards_cards_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_cards_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_cards" ADD CONSTRAINT "pages_blocks_category_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_cards_locales" ADD CONSTRAINT "pages_blocks_category_cards_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_featured_places" ADD CONSTRAINT "pages_blocks_featured_places_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_featured_places_locales" ADD CONSTRAINT "pages_blocks_featured_places_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_featured_places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_place_directory_categories" ADD CONSTRAINT "pages_blocks_place_directory_categories_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dir_cat_filter_cats" ADD CONSTRAINT "dir_cat_filter_cats_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."dir_cat_filters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dir_cat_filters" ADD CONSTRAINT "dir_cat_filters_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dir_cat_filters_locales" ADD CONSTRAINT "dir_cat_filters_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dir_cat_filters"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_place_directory" ADD CONSTRAINT "pages_blocks_place_directory_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_place_directory_locales" ADD CONSTRAINT "pages_blocks_place_directory_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_map_groups" ADD CONSTRAINT "pages_blocks_category_map_groups_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages_blocks_category_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_map" ADD CONSTRAINT "pages_blocks_category_map_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_category_map_locales" ADD CONSTRAINT "pages_blocks_category_map_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_category_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_suggest_box" ADD CONSTRAINT "pages_blocks_suggest_box_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_suggest_box_locales" ADD CONSTRAINT "pages_blocks_suggest_box_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_suggest_box"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_news_portal" ADD CONSTRAINT "pages_blocks_news_portal_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_news_portal_locales" ADD CONSTRAINT "pages_blocks_news_portal_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_news_portal"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_upcoming_events" ADD CONSTRAINT "pages_blocks_upcoming_events_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_upcoming_events_locales" ADD CONSTRAINT "pages_blocks_upcoming_events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_upcoming_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_intro_stats" ADD CONSTRAINT "_pages_v_blocks_category_intro_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_intro_stats_locales" ADD CONSTRAINT "_pages_v_blocks_category_intro_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_intro_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_intro" ADD CONSTRAINT "_pages_v_blocks_category_intro_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_intro_locales" ADD CONSTRAINT "_pages_v_blocks_category_intro_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_intro"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ADD CONSTRAINT "_pages_v_blocks_category_cards_cards_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_cards_cards" ADD CONSTRAINT "_pages_v_blocks_category_cards_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_cards_cards_locales" ADD CONSTRAINT "_pages_v_blocks_category_cards_cards_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_cards_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_cards" ADD CONSTRAINT "_pages_v_blocks_category_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_cards_locales" ADD CONSTRAINT "_pages_v_blocks_category_cards_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_featured_places" ADD CONSTRAINT "_pages_v_blocks_featured_places_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_featured_places_locales" ADD CONSTRAINT "_pages_v_blocks_featured_places_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_featured_places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_place_directory_categories" ADD CONSTRAINT "_pages_v_blocks_place_directory_categories_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dir_cat_filter_cats_v" ADD CONSTRAINT "_dir_cat_filter_cats_v_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_dir_cat_filters_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dir_cat_filters_v" ADD CONSTRAINT "_dir_cat_filters_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_dir_cat_filters_v_locales" ADD CONSTRAINT "_dir_cat_filters_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_dir_cat_filters_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_place_directory" ADD CONSTRAINT "_pages_v_blocks_place_directory_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_place_directory_locales" ADD CONSTRAINT "_pages_v_blocks_place_directory_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_place_directory"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_map_groups" ADD CONSTRAINT "_pages_v_blocks_category_map_groups_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v_blocks_category_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_map" ADD CONSTRAINT "_pages_v_blocks_category_map_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_category_map_locales" ADD CONSTRAINT "_pages_v_blocks_category_map_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_category_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_suggest_box" ADD CONSTRAINT "_pages_v_blocks_suggest_box_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_suggest_box_locales" ADD CONSTRAINT "_pages_v_blocks_suggest_box_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_suggest_box"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_news_portal" ADD CONSTRAINT "_pages_v_blocks_news_portal_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD CONSTRAINT "_pages_v_blocks_news_portal_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_news_portal"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_upcoming_events" ADD CONSTRAINT "_pages_v_blocks_upcoming_events_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" ADD CONSTRAINT "_pages_v_blocks_upcoming_events_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_upcoming_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_programmes" ADD CONSTRAINT "facilities_programmes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "facilities_programmes_locales" ADD CONSTRAINT "facilities_programmes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."facilities_programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_version_programmes" ADD CONSTRAINT "_facilities_v_version_programmes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_facilities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_facilities_v_version_programmes_locales" ADD CONSTRAINT "_facilities_v_version_programmes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_facilities_v_version_programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_sources_queries" ADD CONSTRAINT "news_sources_queries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."news_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_sources_coverage_locations" ADD CONSTRAINT "news_sources_coverage_locations_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."news_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "news_sync_logs" ADD CONSTRAINT "news_sync_logs_source_id_news_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."news_sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_source_id_news_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."news_sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "header_nav_items_children" ADD CONSTRAINT "header_nav_items_children_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "header_nav_items_children_locales" ADD CONSTRAINT "header_nav_items_children_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."header_nav_items_children"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_category_intro_stats_order_idx" ON "pages_blocks_category_intro_stats" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_intro_stats_parent_id_idx" ON "pages_blocks_category_intro_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_category_intro_stats_locales_locale_parent_id_u" ON "pages_blocks_category_intro_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_intro_stats_locales_parent_id_idx" ON "pages_blocks_category_intro_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_intro_order_idx" ON "pages_blocks_category_intro" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_intro_parent_id_idx" ON "pages_blocks_category_intro" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_intro_path_idx" ON "pages_blocks_category_intro" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_category_intro_locales_locale_parent_id_unique" ON "pages_blocks_category_intro_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_intro_locales_parent_id_idx" ON "pages_blocks_category_intro_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_cards_cards_order_idx" ON "pages_blocks_category_cards_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_cards_cards_parent_id_idx" ON "pages_blocks_category_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_cards_cards_image_idx" ON "pages_blocks_category_cards_cards" USING btree ("image_id");
  CREATE UNIQUE INDEX "pages_blocks_category_cards_cards_locales_locale_parent_id_u" ON "pages_blocks_category_cards_cards_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_cards_cards_locales_parent_id_idx" ON "pages_blocks_category_cards_cards_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_cards_order_idx" ON "pages_blocks_category_cards" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_cards_parent_id_idx" ON "pages_blocks_category_cards" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_cards_path_idx" ON "pages_blocks_category_cards" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_category_cards_locales_locale_parent_id_unique" ON "pages_blocks_category_cards_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_cards_locales_parent_id_idx" ON "pages_blocks_category_cards_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_featured_places_order_idx" ON "pages_blocks_featured_places" USING btree ("_order");
  CREATE INDEX "pages_blocks_featured_places_parent_id_idx" ON "pages_blocks_featured_places" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_featured_places_path_idx" ON "pages_blocks_featured_places" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_featured_places_locales_locale_parent_id_unique" ON "pages_blocks_featured_places_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_featured_places_locales_parent_id_idx" ON "pages_blocks_featured_places_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_place_directory_categories_order_idx" ON "pages_blocks_place_directory_categories" USING btree ("order");
  CREATE INDEX "pages_blocks_place_directory_categories_parent_idx" ON "pages_blocks_place_directory_categories" USING btree ("parent_id");
  CREATE INDEX "dir_cat_filter_cats_order_idx" ON "dir_cat_filter_cats" USING btree ("order");
  CREATE INDEX "dir_cat_filter_cats_parent_idx" ON "dir_cat_filter_cats" USING btree ("parent_id");
  CREATE INDEX "dir_cat_filters_order_idx" ON "dir_cat_filters" USING btree ("_order");
  CREATE INDEX "dir_cat_filters_parent_id_idx" ON "dir_cat_filters" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "dir_cat_filters_locales_locale_parent_id_unique" ON "dir_cat_filters_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "dir_cat_filters_locales_parent_id_idx" ON "dir_cat_filters_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_place_directory_order_idx" ON "pages_blocks_place_directory" USING btree ("_order");
  CREATE INDEX "pages_blocks_place_directory_parent_id_idx" ON "pages_blocks_place_directory" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_place_directory_path_idx" ON "pages_blocks_place_directory" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_place_directory_locales_locale_parent_id_unique" ON "pages_blocks_place_directory_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_place_directory_locales_parent_id_idx" ON "pages_blocks_place_directory_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_map_groups_order_idx" ON "pages_blocks_category_map_groups" USING btree ("order");
  CREATE INDEX "pages_blocks_category_map_groups_parent_idx" ON "pages_blocks_category_map_groups" USING btree ("parent_id");
  CREATE INDEX "pages_blocks_category_map_order_idx" ON "pages_blocks_category_map" USING btree ("_order");
  CREATE INDEX "pages_blocks_category_map_parent_id_idx" ON "pages_blocks_category_map" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_category_map_path_idx" ON "pages_blocks_category_map" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_category_map_locales_locale_parent_id_unique" ON "pages_blocks_category_map_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_category_map_locales_parent_id_idx" ON "pages_blocks_category_map_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_suggest_box_order_idx" ON "pages_blocks_suggest_box" USING btree ("_order");
  CREATE INDEX "pages_blocks_suggest_box_parent_id_idx" ON "pages_blocks_suggest_box" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_suggest_box_path_idx" ON "pages_blocks_suggest_box" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_suggest_box_locales_locale_parent_id_unique" ON "pages_blocks_suggest_box_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_suggest_box_locales_parent_id_idx" ON "pages_blocks_suggest_box_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_news_portal_order_idx" ON "pages_blocks_news_portal" USING btree ("_order");
  CREATE INDEX "pages_blocks_news_portal_parent_id_idx" ON "pages_blocks_news_portal" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_news_portal_path_idx" ON "pages_blocks_news_portal" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_news_portal_locales_locale_parent_id_unique" ON "pages_blocks_news_portal_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_news_portal_locales_parent_id_idx" ON "pages_blocks_news_portal_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_upcoming_events_order_idx" ON "pages_blocks_upcoming_events" USING btree ("_order");
  CREATE INDEX "pages_blocks_upcoming_events_parent_id_idx" ON "pages_blocks_upcoming_events" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_upcoming_events_path_idx" ON "pages_blocks_upcoming_events" USING btree ("_path");
  CREATE UNIQUE INDEX "pages_blocks_upcoming_events_locales_locale_parent_id_unique" ON "pages_blocks_upcoming_events_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_upcoming_events_locales_parent_id_idx" ON "pages_blocks_upcoming_events_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_intro_stats_order_idx" ON "_pages_v_blocks_category_intro_stats" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_intro_stats_parent_id_idx" ON "_pages_v_blocks_category_intro_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_intro_stats_locales_locale_parent_i" ON "_pages_v_blocks_category_intro_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_intro_stats_locales_parent_id_idx" ON "_pages_v_blocks_category_intro_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_intro_order_idx" ON "_pages_v_blocks_category_intro" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_intro_parent_id_idx" ON "_pages_v_blocks_category_intro" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_intro_path_idx" ON "_pages_v_blocks_category_intro" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_intro_locales_locale_parent_id_uniq" ON "_pages_v_blocks_category_intro_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_intro_locales_parent_id_idx" ON "_pages_v_blocks_category_intro_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_cards_order_idx" ON "_pages_v_blocks_category_cards_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_cards_cards_parent_id_idx" ON "_pages_v_blocks_category_cards_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_cards_image_idx" ON "_pages_v_blocks_category_cards_cards" USING btree ("image_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_cards_cards_locales_locale_parent_i" ON "_pages_v_blocks_category_cards_cards_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_cards_locales_parent_id_idx" ON "_pages_v_blocks_category_cards_cards_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_order_idx" ON "_pages_v_blocks_category_cards" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_cards_parent_id_idx" ON "_pages_v_blocks_category_cards" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_path_idx" ON "_pages_v_blocks_category_cards" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_cards_locales_locale_parent_id_uniq" ON "_pages_v_blocks_category_cards_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_cards_locales_parent_id_idx" ON "_pages_v_blocks_category_cards_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_featured_places_order_idx" ON "_pages_v_blocks_featured_places" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_featured_places_parent_id_idx" ON "_pages_v_blocks_featured_places" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_featured_places_path_idx" ON "_pages_v_blocks_featured_places" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_featured_places_locales_locale_parent_id_uni" ON "_pages_v_blocks_featured_places_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_featured_places_locales_parent_id_idx" ON "_pages_v_blocks_featured_places_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_place_directory_categories_order_idx" ON "_pages_v_blocks_place_directory_categories" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_place_directory_categories_parent_idx" ON "_pages_v_blocks_place_directory_categories" USING btree ("parent_id");
  CREATE INDEX "_dir_cat_filter_cats_v_order_idx" ON "_dir_cat_filter_cats_v" USING btree ("order");
  CREATE INDEX "_dir_cat_filter_cats_v_parent_idx" ON "_dir_cat_filter_cats_v" USING btree ("parent_id");
  CREATE INDEX "_dir_cat_filters_v_order_idx" ON "_dir_cat_filters_v" USING btree ("_order");
  CREATE INDEX "_dir_cat_filters_v_parent_id_idx" ON "_dir_cat_filters_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_dir_cat_filters_v_locales_locale_parent_id_unique" ON "_dir_cat_filters_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_dir_cat_filters_v_locales_parent_id_idx" ON "_dir_cat_filters_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_place_directory_order_idx" ON "_pages_v_blocks_place_directory" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_place_directory_parent_id_idx" ON "_pages_v_blocks_place_directory" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_place_directory_path_idx" ON "_pages_v_blocks_place_directory" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_place_directory_locales_locale_parent_id_uni" ON "_pages_v_blocks_place_directory_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_place_directory_locales_parent_id_idx" ON "_pages_v_blocks_place_directory_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_map_groups_order_idx" ON "_pages_v_blocks_category_map_groups" USING btree ("order");
  CREATE INDEX "_pages_v_blocks_category_map_groups_parent_idx" ON "_pages_v_blocks_category_map_groups" USING btree ("parent_id");
  CREATE INDEX "_pages_v_blocks_category_map_order_idx" ON "_pages_v_blocks_category_map" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_category_map_parent_id_idx" ON "_pages_v_blocks_category_map" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_category_map_path_idx" ON "_pages_v_blocks_category_map" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_category_map_locales_locale_parent_id_unique" ON "_pages_v_blocks_category_map_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_category_map_locales_parent_id_idx" ON "_pages_v_blocks_category_map_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_suggest_box_order_idx" ON "_pages_v_blocks_suggest_box" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_suggest_box_parent_id_idx" ON "_pages_v_blocks_suggest_box" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_suggest_box_path_idx" ON "_pages_v_blocks_suggest_box" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_suggest_box_locales_locale_parent_id_unique" ON "_pages_v_blocks_suggest_box_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_suggest_box_locales_parent_id_idx" ON "_pages_v_blocks_suggest_box_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_news_portal_order_idx" ON "_pages_v_blocks_news_portal" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_news_portal_parent_id_idx" ON "_pages_v_blocks_news_portal" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_news_portal_path_idx" ON "_pages_v_blocks_news_portal" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_news_portal_locales_locale_parent_id_unique" ON "_pages_v_blocks_news_portal_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_news_portal_locales_parent_id_idx" ON "_pages_v_blocks_news_portal_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_upcoming_events_order_idx" ON "_pages_v_blocks_upcoming_events" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_upcoming_events_parent_id_idx" ON "_pages_v_blocks_upcoming_events" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_upcoming_events_path_idx" ON "_pages_v_blocks_upcoming_events" USING btree ("_path");
  CREATE UNIQUE INDEX "_pages_v_blocks_upcoming_events_locales_locale_parent_id_uni" ON "_pages_v_blocks_upcoming_events_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_upcoming_events_locales_parent_id_idx" ON "_pages_v_blocks_upcoming_events_locales" USING btree ("_parent_id");
  CREATE INDEX "facilities_programmes_order_idx" ON "facilities_programmes" USING btree ("_order");
  CREATE INDEX "facilities_programmes_parent_id_idx" ON "facilities_programmes" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "facilities_programmes_locales_locale_parent_id_unique" ON "facilities_programmes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "facilities_programmes_locales_parent_id_idx" ON "facilities_programmes_locales" USING btree ("_parent_id");
  CREATE INDEX "_facilities_v_version_programmes_order_idx" ON "_facilities_v_version_programmes" USING btree ("_order");
  CREATE INDEX "_facilities_v_version_programmes_parent_id_idx" ON "_facilities_v_version_programmes" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_facilities_v_version_programmes_locales_locale_parent_id_un" ON "_facilities_v_version_programmes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_facilities_v_version_programmes_locales_parent_id_idx" ON "_facilities_v_version_programmes_locales" USING btree ("_parent_id");
  CREATE INDEX "news_sources_queries_order_idx" ON "news_sources_queries" USING btree ("_order");
  CREATE INDEX "news_sources_queries_parent_id_idx" ON "news_sources_queries" USING btree ("_parent_id");
  CREATE INDEX "news_sources_coverage_locations_order_idx" ON "news_sources_coverage_locations" USING btree ("order");
  CREATE INDEX "news_sources_coverage_locations_parent_idx" ON "news_sources_coverage_locations" USING btree ("parent_id");
  CREATE INDEX "news_sources_updated_at_idx" ON "news_sources" USING btree ("updated_at");
  CREATE INDEX "news_sources_created_at_idx" ON "news_sources" USING btree ("created_at");
  CREATE INDEX "news_sync_logs_source_idx" ON "news_sync_logs" USING btree ("source_id");
  CREATE INDEX "news_sync_logs_status_idx" ON "news_sync_logs" USING btree ("status");
  CREATE INDEX "news_sync_logs_started_at_idx" ON "news_sync_logs" USING btree ("started_at");
  CREATE UNIQUE INDEX "news_sync_logs_run_lock_idx" ON "news_sync_logs" USING btree ("run_lock");
  CREATE INDEX "news_sync_logs_execution_id_idx" ON "news_sync_logs" USING btree ("execution_id");
  CREATE INDEX "news_sync_logs_updated_at_idx" ON "news_sync_logs" USING btree ("updated_at");
  CREATE INDEX "news_sync_logs_created_at_idx" ON "news_sync_logs" USING btree ("created_at");
  CREATE INDEX "audit_log_action_idx" ON "audit_log" USING btree ("action");
  CREATE INDEX "audit_log_actor_idx" ON "audit_log" USING btree ("actor_id");
  CREATE INDEX "audit_log_article_id_idx" ON "audit_log" USING btree ("article_id");
  CREATE INDEX "audit_log_source_idx" ON "audit_log" USING btree ("source_id");
  CREATE INDEX "audit_log_updated_at_idx" ON "audit_log" USING btree ("updated_at");
  CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");
  CREATE INDEX "content_submissions_sender_hash_idx" ON "content_submissions" USING btree ("sender_hash");
  CREATE INDEX "content_submissions_updated_at_idx" ON "content_submissions" USING btree ("updated_at");
  CREATE INDEX "content_submissions_created_at_idx" ON "content_submissions" USING btree ("created_at");
  CREATE INDEX "header_nav_items_children_order_idx" ON "header_nav_items_children" USING btree ("_order");
  CREATE INDEX "header_nav_items_children_parent_id_idx" ON "header_nav_items_children" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "header_nav_items_children_locales_locale_parent_id_unique" ON "header_nav_items_children_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "header_nav_items_children_locales_parent_id_idx" ON "header_nav_items_children_locales" USING btree ("_parent_id");
  ALTER TABLE "news" ADD CONSTRAINT "news_featured_image_id_media_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news" ADD CONSTRAINT "news_external_source_id_news_sources_id_fk" FOREIGN KEY ("external_source_id") REFERENCES "public"."news_sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news" ADD CONSTRAINT "news_deleted_by_id_users_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_featured_image_id_media_id_fk" FOREIGN KEY ("version_featured_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_external_source_id_news_sources_id_fk" FOREIGN KEY ("version_external_source_id") REFERENCES "public"."news_sources"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_deleted_by_id_users_id_fk" FOREIGN KEY ("version_deleted_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_sources_fk" FOREIGN KEY ("news_sources_id") REFERENCES "public"."news_sources"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_sync_logs_fk" FOREIGN KEY ("news_sync_logs_id") REFERENCES "public"."news_sync_logs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_audit_log_fk" FOREIGN KEY ("audit_log_id") REFERENCES "public"."audit_log"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_submissions_fk" FOREIGN KEY ("content_submissions_id") REFERENCES "public"."content_submissions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "news_featured_image_idx" ON "news" USING btree ("featured_image_id");
  CREATE INDEX "news_original_article_url_idx" ON "news" USING btree ("original_article_url");
  CREATE INDEX "news_external_source_idx" ON "news" USING btree ("external_source_id");
  CREATE INDEX "news_external_article_id_idx" ON "news" USING btree ("external_article_id");
  CREATE UNIQUE INDEX "news_dedupe_key_idx" ON "news" USING btree ("dedupe_key");
  CREATE INDEX "news_status_idx" ON "news" USING btree ("status");
  CREATE INDEX "news_coverage_location_idx" ON "news" USING btree ("coverage_location");
  CREATE INDEX "news_published_at_idx" ON "news" USING btree ("published_at");
  CREATE INDEX "news_deleted_by_idx" ON "news" USING btree ("deleted_by_id");
  CREATE INDEX "news_deleted_at_idx" ON "news" USING btree ("deleted_at");
  CREATE INDEX "_news_v_version_version_featured_image_idx" ON "_news_v" USING btree ("version_featured_image_id");
  CREATE INDEX "_news_v_version_version_original_article_url_idx" ON "_news_v" USING btree ("version_original_article_url");
  CREATE INDEX "_news_v_version_version_external_source_idx" ON "_news_v" USING btree ("version_external_source_id");
  CREATE INDEX "_news_v_version_version_external_article_id_idx" ON "_news_v" USING btree ("version_external_article_id");
  CREATE INDEX "_news_v_version_version_dedupe_key_idx" ON "_news_v" USING btree ("version_dedupe_key");
  CREATE INDEX "_news_v_version_version_status_idx" ON "_news_v" USING btree ("version_status");
  CREATE INDEX "_news_v_version_version_coverage_location_idx" ON "_news_v" USING btree ("version_coverage_location");
  CREATE INDEX "_news_v_version_version_published_at_idx" ON "_news_v" USING btree ("version_published_at");
  CREATE INDEX "_news_v_version_version_deleted_by_idx" ON "_news_v" USING btree ("version_deleted_by_id");
  CREATE INDEX "_news_v_version_version_deleted_at_idx" ON "_news_v" USING btree ("version_deleted_at");
  CREATE INDEX "media_uploaded_by_idx" ON "media" USING btree ("uploaded_by_id");
  CREATE INDEX "payload_locked_documents_rels_news_sources_id_idx" ON "payload_locked_documents_rels" USING btree ("news_sources_id");
  CREATE INDEX "payload_locked_documents_rels_news_sync_logs_id_idx" ON "payload_locked_documents_rels" USING btree ("news_sync_logs_id");
  CREATE INDEX "payload_locked_documents_rels_audit_log_id_idx" ON "payload_locked_documents_rels" USING btree ("audit_log_id");
  CREATE INDEX "payload_locked_documents_rels_content_submissions_id_idx" ON "payload_locked_documents_rels" USING btree ("content_submissions_id");
  ALTER TABLE "news" DROP COLUMN "type";
  ALTER TABLE "news" DROP COLUMN "published_date";
  ALTER TABLE "news" DROP COLUMN "cover_image_id";
  ALTER TABLE "news" DROP COLUMN "_status";
  ALTER TABLE "news_locales" DROP COLUMN "excerpt";
  ALTER TABLE "_news_v" DROP COLUMN "version_type";
  ALTER TABLE "_news_v" DROP COLUMN "version_published_date";
  ALTER TABLE "_news_v" DROP COLUMN "version_cover_image_id";
  ALTER TABLE "_news_v" DROP COLUMN "version__status";
  ALTER TABLE "_news_v" DROP COLUMN "snapshot";
  ALTER TABLE "_news_v" DROP COLUMN "published_locale";
  ALTER TABLE "_news_v" DROP COLUMN "latest";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_excerpt";
  DROP TYPE "public"."enum_news_type";
  DROP TYPE "public"."enum__news_v_version_type";
  DROP TYPE "public"."enum__news_v_published_locale";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_news_type" AS ENUM('news', 'announcement');
  CREATE TYPE "public"."enum__news_v_version_type" AS ENUM('news', 'announcement');
  CREATE TYPE "public"."enum__news_v_published_locale" AS ENUM('kn', 'en');
  ALTER TABLE "pages_blocks_category_intro_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_intro_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_intro" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_intro_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_cards_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_cards_cards_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_cards_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_featured_places" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_featured_places_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_place_directory_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dir_cat_filter_cats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dir_cat_filters" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "dir_cat_filters_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_place_directory" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_place_directory_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_map_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_map" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_category_map_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_suggest_box" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_suggest_box_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_news_portal" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_news_portal_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_upcoming_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_upcoming_events_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_intro_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_intro_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_intro" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_intro_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_cards_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_cards_cards_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_cards_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_featured_places" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_featured_places_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_place_directory_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_dir_cat_filter_cats_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_dir_cat_filters_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_dir_cat_filters_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_place_directory" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_place_directory_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_map_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_map" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_category_map_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_suggest_box" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_suggest_box_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_news_portal" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_upcoming_events" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_upcoming_events_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "facilities_programmes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "facilities_programmes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_facilities_v_version_programmes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_facilities_v_version_programmes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_sources_queries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_sources_coverage_locations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_sources" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "news_sync_logs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "audit_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "content_submissions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "header_nav_items_children" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "header_nav_items_children_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_blocks_category_intro_stats" CASCADE;
  DROP TABLE "pages_blocks_category_intro_stats_locales" CASCADE;
  DROP TABLE "pages_blocks_category_intro" CASCADE;
  DROP TABLE "pages_blocks_category_intro_locales" CASCADE;
  DROP TABLE "pages_blocks_category_cards_cards" CASCADE;
  DROP TABLE "pages_blocks_category_cards_cards_locales" CASCADE;
  DROP TABLE "pages_blocks_category_cards" CASCADE;
  DROP TABLE "pages_blocks_category_cards_locales" CASCADE;
  DROP TABLE "pages_blocks_featured_places" CASCADE;
  DROP TABLE "pages_blocks_featured_places_locales" CASCADE;
  DROP TABLE "pages_blocks_place_directory_categories" CASCADE;
  DROP TABLE "dir_cat_filter_cats" CASCADE;
  DROP TABLE "dir_cat_filters" CASCADE;
  DROP TABLE "dir_cat_filters_locales" CASCADE;
  DROP TABLE "pages_blocks_place_directory" CASCADE;
  DROP TABLE "pages_blocks_place_directory_locales" CASCADE;
  DROP TABLE "pages_blocks_category_map_groups" CASCADE;
  DROP TABLE "pages_blocks_category_map" CASCADE;
  DROP TABLE "pages_blocks_category_map_locales" CASCADE;
  DROP TABLE "pages_blocks_suggest_box" CASCADE;
  DROP TABLE "pages_blocks_suggest_box_locales" CASCADE;
  DROP TABLE "pages_blocks_news_portal" CASCADE;
  DROP TABLE "pages_blocks_news_portal_locales" CASCADE;
  DROP TABLE "pages_blocks_upcoming_events" CASCADE;
  DROP TABLE "pages_blocks_upcoming_events_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category_intro_stats" CASCADE;
  DROP TABLE "_pages_v_blocks_category_intro_stats_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category_intro" CASCADE;
  DROP TABLE "_pages_v_blocks_category_intro_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category_cards_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_category_cards_cards_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category_cards" CASCADE;
  DROP TABLE "_pages_v_blocks_category_cards_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_featured_places" CASCADE;
  DROP TABLE "_pages_v_blocks_featured_places_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_place_directory_categories" CASCADE;
  DROP TABLE "_dir_cat_filter_cats_v" CASCADE;
  DROP TABLE "_dir_cat_filters_v" CASCADE;
  DROP TABLE "_dir_cat_filters_v_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_place_directory" CASCADE;
  DROP TABLE "_pages_v_blocks_place_directory_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_category_map_groups" CASCADE;
  DROP TABLE "_pages_v_blocks_category_map" CASCADE;
  DROP TABLE "_pages_v_blocks_category_map_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_suggest_box" CASCADE;
  DROP TABLE "_pages_v_blocks_suggest_box_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_news_portal" CASCADE;
  DROP TABLE "_pages_v_blocks_news_portal_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_upcoming_events" CASCADE;
  DROP TABLE "_pages_v_blocks_upcoming_events_locales" CASCADE;
  DROP TABLE "facilities_programmes" CASCADE;
  DROP TABLE "facilities_programmes_locales" CASCADE;
  DROP TABLE "_facilities_v_version_programmes" CASCADE;
  DROP TABLE "_facilities_v_version_programmes_locales" CASCADE;
  DROP TABLE "news_sources_queries" CASCADE;
  DROP TABLE "news_sources_coverage_locations" CASCADE;
  DROP TABLE "news_sources" CASCADE;
  DROP TABLE "news_sync_logs" CASCADE;
  DROP TABLE "audit_log" CASCADE;
  DROP TABLE "content_submissions" CASCADE;
  DROP TABLE "header_nav_items_children" CASCADE;
  DROP TABLE "header_nav_items_children_locales" CASCADE;
  ALTER TABLE "news" DROP CONSTRAINT "news_featured_image_id_media_id_fk";
  
  ALTER TABLE "news" DROP CONSTRAINT "news_external_source_id_news_sources_id_fk";
  
  ALTER TABLE "news" DROP CONSTRAINT "news_deleted_by_id_users_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT "_news_v_version_featured_image_id_media_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT "_news_v_version_external_source_id_news_sources_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT "_news_v_version_deleted_by_id_users_id_fk";
  
  ALTER TABLE "media" DROP CONSTRAINT "media_uploaded_by_id_users_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_news_sources_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_news_sync_logs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_audit_log_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_content_submissions_fk";
  
  ALTER TABLE "facilities" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_facilities_category";
  CREATE TYPE "public"."enum_facilities_category" AS ENUM('government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility');
  ALTER TABLE "facilities" ALTER COLUMN "category" SET DATA TYPE "public"."enum_facilities_category" USING "category"::"public"."enum_facilities_category";
  ALTER TABLE "_facilities_v" ALTER COLUMN "version_category" SET DATA TYPE text;
  DROP TYPE "public"."enum__facilities_v_version_category";
  CREATE TYPE "public"."enum__facilities_v_version_category" AS ENUM('government-school', 'private-school', 'college', 'government-hospital', 'private-hospital', 'clinic', 'bank', 'bus-stop', 'public-facility');
  ALTER TABLE "_facilities_v" ALTER COLUMN "version_category" SET DATA TYPE "public"."enum__facilities_v_version_category" USING "version_category"::"public"."enum__facilities_v_version_category";
  ALTER TABLE "news" ALTER COLUMN "_status" SET DATA TYPE text;
  ALTER TABLE "news" ALTER COLUMN "_status" SET DEFAULT 'draft'::text;
  DROP TYPE "public"."enum_news_status";
  CREATE TYPE "public"."enum_news_status" AS ENUM('draft', 'published');
  ALTER TABLE "news" ALTER COLUMN "_status" SET DEFAULT 'draft'::"public"."enum_news_status";
  ALTER TABLE "news" ALTER COLUMN "_status" SET DATA TYPE "public"."enum_news_status" USING "_status"::"public"."enum_news_status";
  ALTER TABLE "_news_v" ALTER COLUMN "version__status" SET DATA TYPE text;
  ALTER TABLE "_news_v" ALTER COLUMN "version__status" SET DEFAULT 'draft'::text;
  DROP TYPE "public"."enum__news_v_version_status";
  CREATE TYPE "public"."enum__news_v_version_status" AS ENUM('draft', 'published');
  ALTER TABLE "_news_v" ALTER COLUMN "version__status" SET DEFAULT 'draft'::"public"."enum__news_v_version_status";
  ALTER TABLE "_news_v" ALTER COLUMN "version__status" SET DATA TYPE "public"."enum__news_v_version_status" USING "version__status"::"public"."enum__news_v_version_status";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'resident'::text;
  DROP TYPE "public"."enum_users_role";
  CREATE TYPE "public"."enum_users_role" AS ENUM('super-admin', 'resident');
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'resident'::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE "public"."enum_users_role" USING "role"::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::text;
  DROP TYPE "public"."enum_users_account_status";
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'suspended');
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DEFAULT 'active'::"public"."enum_users_account_status";
  ALTER TABLE "users" ALTER COLUMN "account_status" SET DATA TYPE "public"."enum_users_account_status" USING "account_status"::"public"."enum_users_account_status";
  DROP INDEX "news_featured_image_idx";
  DROP INDEX "news_original_article_url_idx";
  DROP INDEX "news_external_source_idx";
  DROP INDEX "news_external_article_id_idx";
  DROP INDEX "news_dedupe_key_idx";
  DROP INDEX "news_status_idx";
  DROP INDEX "news_coverage_location_idx";
  DROP INDEX "news_published_at_idx";
  DROP INDEX "news_deleted_by_idx";
  DROP INDEX "news_deleted_at_idx";
  DROP INDEX "_news_v_version_version_featured_image_idx";
  DROP INDEX "_news_v_version_version_original_article_url_idx";
  DROP INDEX "_news_v_version_version_external_source_idx";
  DROP INDEX "_news_v_version_version_external_article_id_idx";
  DROP INDEX "_news_v_version_version_dedupe_key_idx";
  DROP INDEX "_news_v_version_version_status_idx";
  DROP INDEX "_news_v_version_version_coverage_location_idx";
  DROP INDEX "_news_v_version_version_published_at_idx";
  DROP INDEX "_news_v_version_version_deleted_by_idx";
  DROP INDEX "_news_v_version_version_deleted_at_idx";
  DROP INDEX "media_uploaded_by_idx";
  DROP INDEX "payload_locked_documents_rels_news_sources_id_idx";
  DROP INDEX "payload_locked_documents_rels_news_sync_logs_id_idx";
  DROP INDEX "payload_locked_documents_rels_audit_log_id_idx";
  DROP INDEX "payload_locked_documents_rels_content_submissions_id_idx";
  ALTER TABLE "news" ALTER COLUMN "slug" DROP NOT NULL;
  ALTER TABLE "_news_v" ALTER COLUMN "version_slug" DROP NOT NULL;
  ALTER TABLE "news" ADD COLUMN "type" "enum_news_type" DEFAULT 'news';
  ALTER TABLE "news" ADD COLUMN "published_date" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN "cover_image_id" integer;
  ALTER TABLE "news" ADD COLUMN "_status" "enum_news_status" DEFAULT 'draft';
  ALTER TABLE "news_locales" ADD COLUMN "excerpt" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_type" "enum__news_v_version_type" DEFAULT 'news';
  ALTER TABLE "_news_v" ADD COLUMN "version_published_date" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_cover_image_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version__status" "enum__news_v_version_status" DEFAULT 'draft';
  ALTER TABLE "_news_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_news_v" ADD COLUMN "published_locale" "enum__news_v_published_locale";
  ALTER TABLE "_news_v" ADD COLUMN "latest" boolean;
  ALTER TABLE "_news_v_locales" ADD COLUMN "version_excerpt" varchar;
  ALTER TABLE "news" ADD CONSTRAINT "news_cover_image_id_media_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_cover_image_id_media_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "news_cover_image_idx" ON "news" USING btree ("cover_image_id");
  CREATE INDEX "news__status_idx" ON "news" USING btree ("_status");
  CREATE INDEX "_news_v_version_version_cover_image_idx" ON "_news_v" USING btree ("version_cover_image_id");
  CREATE INDEX "_news_v_version_version__status_idx" ON "_news_v" USING btree ("version__status");
  CREATE INDEX "_news_v_snapshot_idx" ON "_news_v" USING btree ("snapshot");
  CREATE INDEX "_news_v_published_locale_idx" ON "_news_v" USING btree ("published_locale");
  CREATE INDEX "_news_v_latest_idx" ON "_news_v" USING btree ("latest");
  ALTER TABLE "pages_blocks_page_hero" DROP COLUMN "breadcrumb_parent_type";
  ALTER TABLE "pages_blocks_page_hero" DROP COLUMN "breadcrumb_parent_new_tab";
  ALTER TABLE "pages_blocks_page_hero" DROP COLUMN "breadcrumb_parent_url";
  ALTER TABLE "pages_blocks_page_hero_locales" DROP COLUMN "breadcrumb_parent_label";
  ALTER TABLE "_pages_v_blocks_page_hero" DROP COLUMN "breadcrumb_parent_type";
  ALTER TABLE "_pages_v_blocks_page_hero" DROP COLUMN "breadcrumb_parent_new_tab";
  ALTER TABLE "_pages_v_blocks_page_hero" DROP COLUMN "breadcrumb_parent_url";
  ALTER TABLE "_pages_v_blocks_page_hero_locales" DROP COLUMN "breadcrumb_parent_label";
  ALTER TABLE "places" DROP COLUMN "featured_on_overview";
  ALTER TABLE "places" DROP COLUMN "major";
  ALTER TABLE "places" DROP COLUMN "contact_phone";
  ALTER TABLE "places" DROP COLUMN "contact_email";
  ALTER TABLE "places" DROP COLUMN "last_reviewed";
  ALTER TABLE "places_locales" DROP COLUMN "history";
  ALTER TABLE "places_locales" DROP COLUMN "history_verified";
  ALTER TABLE "places_locales" DROP COLUMN "significance";
  ALTER TABLE "places_locales" DROP COLUMN "significance_verified";
  ALTER TABLE "places_locales" DROP COLUMN "festivals";
  ALTER TABLE "places_locales" DROP COLUMN "festivals_verified";
  ALTER TABLE "places_locales" DROP COLUMN "locality";
  ALTER TABLE "_places_v" DROP COLUMN "version_featured_on_overview";
  ALTER TABLE "_places_v" DROP COLUMN "version_major";
  ALTER TABLE "_places_v" DROP COLUMN "version_contact_phone";
  ALTER TABLE "_places_v" DROP COLUMN "version_contact_email";
  ALTER TABLE "_places_v" DROP COLUMN "version_last_reviewed";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_history";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_history_verified";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_significance";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_significance_verified";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_festivals";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_festivals_verified";
  ALTER TABLE "_places_v_locales" DROP COLUMN "version_locality";
  ALTER TABLE "facilities" DROP COLUMN "featured";
  ALTER TABLE "facilities" DROP COLUMN "last_reviewed";
  ALTER TABLE "facilities_locales" DROP COLUMN "locality";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_featured";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_last_reviewed";
  ALTER TABLE "_facilities_v_locales" DROP COLUMN "version_locality";
  ALTER TABLE "news" DROP COLUMN "featured_image_id";
  ALTER TABLE "news" DROP COLUMN "image_credit";
  ALTER TABLE "news" DROP COLUMN "news_origin";
  ALTER TABLE "news" DROP COLUMN "source_type";
  ALTER TABLE "news" DROP COLUMN "source_name";
  ALTER TABLE "news" DROP COLUMN "source_url";
  ALTER TABLE "news" DROP COLUMN "original_article_url";
  ALTER TABLE "news" DROP COLUMN "external_source_id";
  ALTER TABLE "news" DROP COLUMN "source_permission_status";
  ALTER TABLE "news" DROP COLUMN "external_article_id";
  ALTER TABLE "news" DROP COLUMN "original_language";
  ALTER TABLE "news" DROP COLUMN "dedupe_key";
  ALTER TABLE "news" DROP COLUMN "original_published_at";
  ALTER TABLE "news" DROP COLUMN "imported_at";
  ALTER TABLE "news" DROP COLUMN "last_synced_at";
  ALTER TABLE "news" DROP COLUMN "review_note";
  ALTER TABLE "news" DROP COLUMN "status";
  ALTER TABLE "news" DROP COLUMN "category";
  ALTER TABLE "news" DROP COLUMN "coverage_location";
  ALTER TABLE "news" DROP COLUMN "featured";
  ALTER TABLE "news" DROP COLUMN "show_as_announcement";
  ALTER TABLE "news" DROP COLUMN "published_at";
  ALTER TABLE "news" DROP COLUMN "author_name";
  ALTER TABLE "news" DROP COLUMN "created_by_source";
  ALTER TABLE "news" DROP COLUMN "deleted_by_id";
  ALTER TABLE "news" DROP COLUMN "deleted_at";
  ALTER TABLE "news_locales" DROP COLUMN "summary";
  ALTER TABLE "news_locales" DROP COLUMN "image_caption";
  ALTER TABLE "news_locales" DROP COLUMN "source_attribution";
  ALTER TABLE "_news_v" DROP COLUMN "version_featured_image_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_image_credit";
  ALTER TABLE "_news_v" DROP COLUMN "version_news_origin";
  ALTER TABLE "_news_v" DROP COLUMN "version_source_type";
  ALTER TABLE "_news_v" DROP COLUMN "version_source_name";
  ALTER TABLE "_news_v" DROP COLUMN "version_source_url";
  ALTER TABLE "_news_v" DROP COLUMN "version_original_article_url";
  ALTER TABLE "_news_v" DROP COLUMN "version_external_source_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_source_permission_status";
  ALTER TABLE "_news_v" DROP COLUMN "version_external_article_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_original_language";
  ALTER TABLE "_news_v" DROP COLUMN "version_dedupe_key";
  ALTER TABLE "_news_v" DROP COLUMN "version_original_published_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_imported_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_last_synced_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_review_note";
  ALTER TABLE "_news_v" DROP COLUMN "version_status";
  ALTER TABLE "_news_v" DROP COLUMN "version_category";
  ALTER TABLE "_news_v" DROP COLUMN "version_coverage_location";
  ALTER TABLE "_news_v" DROP COLUMN "version_featured";
  ALTER TABLE "_news_v" DROP COLUMN "version_show_as_announcement";
  ALTER TABLE "_news_v" DROP COLUMN "version_published_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_author_name";
  ALTER TABLE "_news_v" DROP COLUMN "version_created_by_source";
  ALTER TABLE "_news_v" DROP COLUMN "version_deleted_by_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_summary";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_image_caption";
  ALTER TABLE "_news_v_locales" DROP COLUMN "version_source_attribution";
  ALTER TABLE "media" DROP COLUMN "uploaded_by_id";
  ALTER TABLE "users" DROP COLUMN "coverage_location";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "news_sources_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "news_sync_logs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "audit_log_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "content_submissions_id";
  DROP TYPE "public"."enum_pages_blocks_page_hero_breadcrumb_parent_type";
  DROP TYPE "public"."enum_pages_blocks_category_intro_stats_icon";
  DROP TYPE "public"."enum_pages_blocks_category_intro_stats_figure";
  DROP TYPE "public"."enum_pages_blocks_category_intro_stats_figure_style";
  DROP TYPE "public"."enum_pages_blocks_category_intro_cta_type";
  DROP TYPE "public"."enum_pages_blocks_category_cards_cards_icon";
  DROP TYPE "public"."enum_pages_blocks_category_cards_cards_cta_type";
  DROP TYPE "public"."enum_pages_blocks_featured_places_view_all_type";
  DROP TYPE "public"."enum_pages_blocks_place_directory_categories";
  DROP TYPE "public"."enum_dir_cat_filter_cats";
  DROP TYPE "public"."enum_pages_blocks_place_directory_source";
  DROP TYPE "public"."enum_pages_blocks_category_map_groups";
  DROP TYPE "public"."enum_pages_blocks_category_map_cta_type";
  DROP TYPE "public"."enum_pages_blocks_suggest_box_section";
  DROP TYPE "public"."enum__pages_v_blocks_page_hero_breadcrumb_parent_type";
  DROP TYPE "public"."enum__pages_v_blocks_category_intro_stats_icon";
  DROP TYPE "public"."enum__pages_v_blocks_category_intro_stats_figure";
  DROP TYPE "public"."enum__pages_v_blocks_category_intro_stats_figure_style";
  DROP TYPE "public"."enum__pages_v_blocks_category_intro_cta_type";
  DROP TYPE "public"."enum__pages_v_blocks_category_cards_cards_icon";
  DROP TYPE "public"."enum__pages_v_blocks_category_cards_cards_cta_type";
  DROP TYPE "public"."enum__pages_v_blocks_featured_places_view_all_type";
  DROP TYPE "public"."enum__pages_v_blocks_place_directory_categories";
  DROP TYPE "public"."enum__pages_v_blocks_place_directory_source";
  DROP TYPE "public"."enum__pages_v_blocks_category_map_groups";
  DROP TYPE "public"."enum__pages_v_blocks_category_map_cta_type";
  DROP TYPE "public"."enum__pages_v_blocks_suggest_box_section";
  DROP TYPE "public"."enum_news_news_origin";
  DROP TYPE "public"."enum_news_source_type";
  DROP TYPE "public"."enum_news_source_permission_status";
  DROP TYPE "public"."enum_news_original_language";
  DROP TYPE "public"."enum_news_category";
  DROP TYPE "public"."enum_news_coverage_location";
  DROP TYPE "public"."enum_news_created_by_source";
  DROP TYPE "public"."enum__news_v_version_news_origin";
  DROP TYPE "public"."enum__news_v_version_source_type";
  DROP TYPE "public"."enum__news_v_version_source_permission_status";
  DROP TYPE "public"."enum__news_v_version_original_language";
  DROP TYPE "public"."enum__news_v_version_category";
  DROP TYPE "public"."enum__news_v_version_coverage_location";
  DROP TYPE "public"."enum__news_v_version_created_by_source";
  DROP TYPE "public"."enum_news_sources_queries_coverage_location";
  DROP TYPE "public"."enum_news_sources_coverage_locations";
  DROP TYPE "public"."enum_news_sources_provider";
  DROP TYPE "public"."enum_news_sources_default_category";
  DROP TYPE "public"."enum_news_sources_source_language";
  DROP TYPE "public"."enum_news_sources_trust_level";
  DROP TYPE "public"."enum_news_sources_content_usage";
  DROP TYPE "public"."enum_news_sync_logs_trigger";
  DROP TYPE "public"."enum_news_sync_logs_status";
  DROP TYPE "public"."enum_audit_log_action";
  DROP TYPE "public"."enum_audit_log_actor_type";
  DROP TYPE "public"."enum_content_submissions_kind";
  DROP TYPE "public"."enum_content_submissions_section";
  DROP TYPE "public"."enum_content_submissions_language";
  DROP TYPE "public"."enum_content_submissions_status";
  DROP TYPE "public"."enum_users_coverage_location";
  DROP TYPE "public"."enum_header_nav_items_children_link_type";`)
}
