import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "news" ADD COLUMN "expires_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN "version_expires_at" timestamp(3) with time zone;
  CREATE INDEX "news_expires_at_idx" ON "news" USING btree ("expires_at");
  CREATE INDEX "_news_v_version_version_expires_at_idx" ON "_news_v" USING btree ("version_expires_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "news_expires_at_idx";
  DROP INDEX "_news_v_version_version_expires_at_idx";
  ALTER TABLE "news" DROP COLUMN "expires_at";
  ALTER TABLE "_news_v" DROP COLUMN "version_expires_at";`)
}
