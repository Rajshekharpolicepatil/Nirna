import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'pages';
  ALTER TYPE "public"."enum_users_permissions_module" ADD VALUE 'village-profile';
  ALTER TYPE "public"."enum_permission_presets_permissions_module" ADD VALUE 'pages';
  ALTER TYPE "public"."enum_permission_presets_permissions_module" ADD VALUE 'village-profile';
  ALTER TABLE "users" ADD COLUMN "effective_permissions" jsonb;
  ALTER TABLE "users_rels" ADD COLUMN "permission_presets_id" integer;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_permission_presets_fk" FOREIGN KEY ("permission_presets_id") REFERENCES "public"."permission_presets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_rels_permission_presets_id_idx" ON "users_rels" USING btree ("permission_presets_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Undo: the Website pages / Village profile rows and the account↔set links cannot exist in the
  // previous schema, so they are removed first (the accounts keep all their other rows).
  await db.execute(sql`
   DELETE FROM "users_permissions" WHERE "module" IN ('pages', 'village-profile');
  DELETE FROM "permission_presets_permissions" WHERE "module" IN ('pages', 'village-profile');
  DELETE FROM "users_rels" WHERE "permission_presets_id" IS NOT NULL;
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_permission_presets_fk";
  
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_users_permissions_module";
  CREATE TYPE "public"."enum_users_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements');
  ALTER TABLE "users_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_users_permissions_module" USING "module"::"public"."enum_users_permissions_module";
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE text;
  DROP TYPE "public"."enum_permission_presets_permissions_module";
  CREATE TYPE "public"."enum_permission_presets_permissions_module" AS ENUM('news', 'events', 'places', 'facilities', 'map-locations', 'feedback', 'project-suggestions', 'complaints', 'development-projects', 'finance', 'meetings', 'announcements');
  ALTER TABLE "permission_presets_permissions" ALTER COLUMN "module" SET DATA TYPE "public"."enum_permission_presets_permissions_module" USING "module"::"public"."enum_permission_presets_permissions_module";
  DROP INDEX "users_rels_permission_presets_id_idx";
  ALTER TABLE "users" DROP COLUMN "effective_permissions";
  ALTER TABLE "users_rels" DROP COLUMN "permission_presets_id";`)
}
