import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" ADD COLUMN "last_name" varchar;
  ALTER TABLE "residents" ADD COLUMN "last_name" varchar;
  ALTER TABLE "account_texts_locales" ADD COLUMN "register_last_name" varchar;
  ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "profile_last_name" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" DROP COLUMN "last_name";
  ALTER TABLE "residents" DROP COLUMN "last_name";
  ALTER TABLE "account_texts_locales" DROP COLUMN "register_last_name";
  ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "profile_last_name";`)
}
