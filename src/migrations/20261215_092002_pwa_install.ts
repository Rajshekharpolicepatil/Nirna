import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Installable app (PWA): Site Settings › "Install as app". Adds the popup switch, page count and
 * snooze days, plus the popup, update-message and offline-page words in both languages, and fills
 * those words in for the existing Site Settings (only where still empty). Additive only.
 */
const TEXTS: Record<'kn' | 'en', Record<string, string>> = {
  kn: {
    install_app_app_name: 'ನಿರ್ಣಾ',
    install_app_heading: 'ನಿರ್ಣಾ ಆ್ಯಪ್ ಪಡೆಯಿರಿ',
    install_app_install_text: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ ಒಂದೇ ಸ್ಪರ್ಶದಲ್ಲಿ ತೆರೆಯಿರಿ; ನಿಧಾನ ಇಂಟರ್ನೆಟ್‌ನಲ್ಲೂ ಬೇಗ ತೆರೆಯುತ್ತದೆ.',
    install_app_ios_text: '{share} ಒತ್ತಿ, ನಂತರ “ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ” (Add to Home Screen) ಆಯ್ಕೆಮಾಡಿ.',
    install_app_share_label: 'ಹಂಚಿಕೊಳ್ಳಿ (Share)',
    install_app_install_button: 'ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',
    install_app_later_button: 'ಈಗ ಬೇಡ',
    install_app_close_label: 'ಮುಚ್ಚಿ',
    install_app_update_text: 'ವೆಬ್‌ಸೈಟ್‌ನ ಹೊಸ ಆವೃತ್ತಿ ಸಿದ್ಧವಿದೆ.',
    install_app_update_button: 'ನವೀಕರಿಸಿ',
    install_app_offline_heading: 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ',
    install_app_offline_text: 'ಈ ಪುಟ ತೆರೆಯಲು ಇಂಟರ್ನೆಟ್ ಬೇಕು. ಸಂಪರ್ಕ ಮರಳಿದಾಗ ಪುಟ ತಾನಾಗಿಯೇ ತೆರೆಯುತ್ತದೆ.',
    install_app_offline_retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  },
  en: {
    install_app_app_name: 'Nirna',
    install_app_heading: 'Get the Nirna app',
    install_app_install_text: 'Open it from your home screen in one tap. Loads quickly even on slow internet.',
    install_app_ios_text: 'Tap {share}, then “Add to Home Screen”.',
    install_app_share_label: 'Share',
    install_app_install_button: 'Install',
    install_app_later_button: 'Not now',
    install_app_close_label: 'Close',
    install_app_update_text: 'A new version of the website is ready.',
    install_app_update_button: 'Update',
    install_app_offline_heading: 'No internet connection',
    install_app_offline_text: 'This page needs the internet. It opens by itself when the connection is back.',
    install_app_offline_retry: 'Try again',
  },
}


export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "install_app_enabled" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "install_app_min_pages" numeric DEFAULT 2 NOT NULL;
  ALTER TABLE "site_settings" ADD COLUMN "install_app_snooze_days" numeric DEFAULT 30 NOT NULL;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_app_name" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_heading" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_install_text" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_ios_text" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_share_label" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_install_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_later_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_close_label" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_update_text" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_update_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_offline_heading" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_offline_retry" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "install_app_offline_text" varchar;`)

  for (const [locale, texts] of Object.entries(TEXTS)) {
    for (const [column, value] of Object.entries(texts)) {
      const col = sql.identifier(column)
      await db.execute(sql`
        UPDATE "site_settings_locales" SET ${col} = ${value}
        WHERE "_locale" = ${locale} AND (${col} IS NULL OR ${col} = '')`)
    }
  }
  payload.logger.info('pwa_install: Install as app settings added')
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP COLUMN "install_app_enabled";
  ALTER TABLE "site_settings" DROP COLUMN "install_app_min_pages";
  ALTER TABLE "site_settings" DROP COLUMN "install_app_snooze_days";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_app_name";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_heading";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_install_text";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_ios_text";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_share_label";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_install_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_later_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_close_label";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_update_text";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_update_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_offline_heading";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_offline_retry";
  ALTER TABLE "site_settings_locales" DROP COLUMN "install_app_offline_text";`)
}
