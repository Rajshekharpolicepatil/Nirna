import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "seo_image_id" integer;
  ALTER TABLE "pages" ADD COLUMN "seo_noindex" boolean;
  ALTER TABLE "pages" ADD COLUMN "seo_canonical_url" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_seo_image_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_seo_noindex" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "version_seo_canonical_url" varchar;
  ALTER TABLE "places" ADD COLUMN "seo_image_id" integer;
  ALTER TABLE "places" ADD COLUMN "seo_noindex" boolean;
  ALTER TABLE "places" ADD COLUMN "seo_canonical_url" varchar;
  ALTER TABLE "_places_v" ADD COLUMN "version_seo_image_id" integer;
  ALTER TABLE "_places_v" ADD COLUMN "version_seo_noindex" boolean;
  ALTER TABLE "_places_v" ADD COLUMN "version_seo_canonical_url" varchar;
  ALTER TABLE "facilities" ADD COLUMN "seo_image_id" integer;
  ALTER TABLE "facilities" ADD COLUMN "seo_noindex" boolean;
  ALTER TABLE "facilities" ADD COLUMN "seo_canonical_url" varchar;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_seo_image_id" integer;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_seo_noindex" boolean;
  ALTER TABLE "_facilities_v" ADD COLUMN "version_seo_canonical_url" varchar;
  ALTER TABLE "news" ADD COLUMN "seo_image_id" integer;
  ALTER TABLE "news" ADD COLUMN "seo_noindex" boolean;
  ALTER TABLE "news" ADD COLUMN "seo_canonical_url" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_seo_image_id" integer;
  ALTER TABLE "_news_v" ADD COLUMN "version_seo_noindex" boolean;
  ALTER TABLE "_news_v" ADD COLUMN "version_seo_canonical_url" varchar;
  ALTER TABLE "events" ADD COLUMN "seo_image_id" integer;
  ALTER TABLE "events" ADD COLUMN "seo_noindex" boolean;
  ALTER TABLE "events" ADD COLUMN "seo_canonical_url" varchar;
  ALTER TABLE "events_locales" ADD COLUMN "seo_title" varchar;
  ALTER TABLE "events_locales" ADD COLUMN "seo_description" varchar;
  ALTER TABLE "_events_v" ADD COLUMN "version_seo_image_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_seo_noindex" boolean;
  ALTER TABLE "_events_v" ADD COLUMN "version_seo_canonical_url" varchar;
  ALTER TABLE "_events_v_locales" ADD COLUMN "version_seo_title" varchar;
  ALTER TABLE "_events_v_locales" ADD COLUMN "version_seo_description" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "og_image_default_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "google_site_verification" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "bing_site_verification" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "hide_from_search_engines" boolean;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "places" ADD CONSTRAINT "places_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "facilities" ADD CONSTRAINT "facilities_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_facilities_v" ADD CONSTRAINT "_facilities_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "news" ADD CONSTRAINT "news_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_news_v" ADD CONSTRAINT "_news_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_og_image_default_id_media_id_fk" FOREIGN KEY ("og_image_default_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_seo_seo_image_idx" ON "pages" USING btree ("seo_image_id");
  CREATE INDEX "_pages_v_version_seo_version_seo_image_idx" ON "_pages_v" USING btree ("version_seo_image_id");
  CREATE INDEX "places_seo_seo_image_idx" ON "places" USING btree ("seo_image_id");
  CREATE INDEX "_places_v_version_seo_version_seo_image_idx" ON "_places_v" USING btree ("version_seo_image_id");
  CREATE INDEX "facilities_seo_seo_image_idx" ON "facilities" USING btree ("seo_image_id");
  CREATE INDEX "_facilities_v_version_seo_version_seo_image_idx" ON "_facilities_v" USING btree ("version_seo_image_id");
  CREATE INDEX "news_seo_seo_image_idx" ON "news" USING btree ("seo_image_id");
  CREATE INDEX "_news_v_version_seo_version_seo_image_idx" ON "_news_v" USING btree ("version_seo_image_id");
  CREATE INDEX "events_seo_seo_image_idx" ON "events" USING btree ("seo_image_id");
  CREATE INDEX "_events_v_version_seo_version_seo_image_idx" ON "_events_v" USING btree ("version_seo_image_id");
  CREATE INDEX "site_settings_og_image_default_idx" ON "site_settings" USING btree ("og_image_default_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" DROP CONSTRAINT "pages_seo_image_id_media_id_fk";
  
  ALTER TABLE "_pages_v" DROP CONSTRAINT "_pages_v_version_seo_image_id_media_id_fk";
  
  ALTER TABLE "places" DROP CONSTRAINT "places_seo_image_id_media_id_fk";
  
  ALTER TABLE "_places_v" DROP CONSTRAINT "_places_v_version_seo_image_id_media_id_fk";
  
  ALTER TABLE "facilities" DROP CONSTRAINT "facilities_seo_image_id_media_id_fk";
  
  ALTER TABLE "_facilities_v" DROP CONSTRAINT "_facilities_v_version_seo_image_id_media_id_fk";
  
  ALTER TABLE "news" DROP CONSTRAINT "news_seo_image_id_media_id_fk";
  
  ALTER TABLE "_news_v" DROP CONSTRAINT "_news_v_version_seo_image_id_media_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT "events_seo_image_id_media_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_seo_image_id_media_id_fk";
  
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_og_image_default_id_media_id_fk";
  
  DROP INDEX "pages_seo_seo_image_idx";
  DROP INDEX "_pages_v_version_seo_version_seo_image_idx";
  DROP INDEX "places_seo_seo_image_idx";
  DROP INDEX "_places_v_version_seo_version_seo_image_idx";
  DROP INDEX "facilities_seo_seo_image_idx";
  DROP INDEX "_facilities_v_version_seo_version_seo_image_idx";
  DROP INDEX "news_seo_seo_image_idx";
  DROP INDEX "_news_v_version_seo_version_seo_image_idx";
  DROP INDEX "events_seo_seo_image_idx";
  DROP INDEX "_events_v_version_seo_version_seo_image_idx";
  DROP INDEX "site_settings_og_image_default_idx";
  ALTER TABLE "pages" DROP COLUMN "seo_image_id";
  ALTER TABLE "pages" DROP COLUMN "seo_noindex";
  ALTER TABLE "pages" DROP COLUMN "seo_canonical_url";
  ALTER TABLE "_pages_v" DROP COLUMN "version_seo_image_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_seo_noindex";
  ALTER TABLE "_pages_v" DROP COLUMN "version_seo_canonical_url";
  ALTER TABLE "places" DROP COLUMN "seo_image_id";
  ALTER TABLE "places" DROP COLUMN "seo_noindex";
  ALTER TABLE "places" DROP COLUMN "seo_canonical_url";
  ALTER TABLE "_places_v" DROP COLUMN "version_seo_image_id";
  ALTER TABLE "_places_v" DROP COLUMN "version_seo_noindex";
  ALTER TABLE "_places_v" DROP COLUMN "version_seo_canonical_url";
  ALTER TABLE "facilities" DROP COLUMN "seo_image_id";
  ALTER TABLE "facilities" DROP COLUMN "seo_noindex";
  ALTER TABLE "facilities" DROP COLUMN "seo_canonical_url";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_seo_image_id";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_seo_noindex";
  ALTER TABLE "_facilities_v" DROP COLUMN "version_seo_canonical_url";
  ALTER TABLE "news" DROP COLUMN "seo_image_id";
  ALTER TABLE "news" DROP COLUMN "seo_noindex";
  ALTER TABLE "news" DROP COLUMN "seo_canonical_url";
  ALTER TABLE "_news_v" DROP COLUMN "version_seo_image_id";
  ALTER TABLE "_news_v" DROP COLUMN "version_seo_noindex";
  ALTER TABLE "_news_v" DROP COLUMN "version_seo_canonical_url";
  ALTER TABLE "events" DROP COLUMN "seo_image_id";
  ALTER TABLE "events" DROP COLUMN "seo_noindex";
  ALTER TABLE "events" DROP COLUMN "seo_canonical_url";
  ALTER TABLE "events_locales" DROP COLUMN "seo_title";
  ALTER TABLE "events_locales" DROP COLUMN "seo_description";
  ALTER TABLE "_events_v" DROP COLUMN "version_seo_image_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_seo_noindex";
  ALTER TABLE "_events_v" DROP COLUMN "version_seo_canonical_url";
  ALTER TABLE "_events_v_locales" DROP COLUMN "version_seo_title";
  ALTER TABLE "_events_v_locales" DROP COLUMN "version_seo_description";
  ALTER TABLE "site_settings" DROP COLUMN "og_image_default_id";
  ALTER TABLE "site_settings" DROP COLUMN "google_site_verification";
  ALTER TABLE "site_settings" DROP COLUMN "bing_site_verification";
  ALTER TABLE "site_settings" DROP COLUMN "hide_from_search_engines";`)
}
