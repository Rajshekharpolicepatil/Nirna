import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "events" ADD COLUMN "expires_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_expires_at" timestamp(3) with time zone;
  CREATE INDEX "events_expires_at_idx" ON "events" USING btree ("expires_at");
  CREATE INDEX "_events_v_version_version_expires_at_idx" ON "_events_v" USING btree ("version_expires_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "events_expires_at_idx";
  DROP INDEX "_events_v_version_version_expires_at_idx";
  ALTER TABLE "events" DROP COLUMN "expires_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_expires_at";`)
}
