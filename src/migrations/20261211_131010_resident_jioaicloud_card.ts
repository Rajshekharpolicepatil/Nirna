import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * December 2026: JioAICloud card on the Resident Dashboard. Four new texts in "Resident Dashboard
 * texts" → Account area, filled in Kannada and English (only where still empty, so nothing an
 * editor wrote is replaced). Emptying the heading in the admin hides the card.
 */
const TEXTS = {
  en: {
    heading: 'JioAICloud',
    text: 'Keep your photos and documents safe in your Jio cloud storage. Sign in with your own Jio account.',
    open: 'Open JioAICloud',
    newTab: '(opens in a new tab)',
  },
  kn: {
    heading: 'ಜಿಯೋ AI ಕ್ಲೌಡ್ (JioAICloud)',
    text: 'ನಿಮ್ಮ ಫೋಟೋಗಳು ಮತ್ತು ದಾಖಲೆಗಳನ್ನು ಜಿಯೋ ಕ್ಲೌಡ್ ಸಂಗ್ರಹದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿಡಿ. ನಿಮ್ಮ ಸ್ವಂತ ಜಿಯೋ ಖಾತೆಯಿಂದ ಲಾಗಿನ್ ಮಾಡಿ.',
    open: 'JioAICloud ತೆರೆಯಿರಿ',
    newTab: '(ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ)',
  },
} as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_jio_ai_cloud_heading" varchar;
    ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_jio_ai_cloud_text" varchar;
    ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_jio_ai_cloud_open" varchar;
    ALTER TABLE "resident_dashboard_texts_locales" ADD COLUMN "account_area_new_tab" varchar;`)
  for (const [locale, t] of Object.entries(TEXTS)) {
    await db.execute(sql`
      UPDATE "resident_dashboard_texts_locales" SET
        "account_area_jio_ai_cloud_heading" = COALESCE("account_area_jio_ai_cloud_heading", ${t.heading}),
        "account_area_jio_ai_cloud_text" = COALESCE("account_area_jio_ai_cloud_text", ${t.text}),
        "account_area_jio_ai_cloud_open" = COALESCE("account_area_jio_ai_cloud_open", ${t.open}),
        "account_area_new_tab" = COALESCE("account_area_new_tab", ${t.newTab})
      WHERE "_locale" = ${locale};`)
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_jio_ai_cloud_heading";
    ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_jio_ai_cloud_text";
    ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_jio_ai_cloud_open";
    ALTER TABLE "resident_dashboard_texts_locales" DROP COLUMN "account_area_new_tab";`)
}
