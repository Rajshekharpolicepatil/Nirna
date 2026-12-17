import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "article_view_picture_label" varchar;
  ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "article_download_label" varchar;
  ALTER TABLE "pages_blocks_news_portal_locales" ADD COLUMN "article_close_label" varchar;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "article_view_picture_label" varchar;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "article_download_label" varchar;
  ALTER TABLE "_pages_v_blocks_news_portal_locales" ADD COLUMN "article_close_label" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "corrections_enabled" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "corrections_whatsapp_number" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "corrections_email" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_heading" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_message" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_whatsapp_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_email_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_ok_button" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_box_heading" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_box_text" varchar;
  ALTER TABLE "site_settings_locales" ADD COLUMN "corrections_message_template" varchar;`)

  // Starting words (all editable in the CMS). Poster / picture viewer: Village Updates page →
  // Village Updates box → Article page labels; filled in the page and its saved versions alike,
  // so publishing from the latest version keeps them.
  for (const table of ['pages_blocks_news_portal_locales', '_pages_v_blocks_news_portal_locales']) {
    await db.execute(sql`
      UPDATE ${sql.identifier(table)} SET
        article_view_picture_label = CASE _locale WHEN 'kn' THEN 'ಪೂರ್ಣ ಗಾತ್ರದಲ್ಲಿ ನೋಡಿ' ELSE 'View full size' END,
        article_download_label = CASE _locale WHEN 'kn' THEN 'ಚಿತ್ರ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' ELSE 'Download picture' END,
        article_close_label = CASE _locale WHEN 'kn' THEN 'ಮುಚ್ಚಿ' ELSE 'Close' END
      WHERE _locale IN ('en', 'kn')`)
  }

  // Corrections notice: Site Settings › Corrections notice. Stays hidden until a WhatsApp number or
  // an email is filled in there.
  await db.execute(sql`
    UPDATE site_settings_locales SET
      corrections_heading = 'Help us keep Nirna’s information correct',
      corrections_message = 'The information and photos on this website were gathered from research and from talking with villagers. Some details may be incomplete or out of date. If you spot a mistake, or can add something, please tell us.',
      corrections_whatsapp_button = 'WhatsApp',
      corrections_email_button = 'Email',
      corrections_ok_button = 'OK, got it',
      corrections_box_heading = 'Spotted a mistake on this page?',
      corrections_box_text = 'Tell us and we’ll correct it.',
      corrections_message_template = 'Correction for the page "{page}": {url}'
    WHERE _locale = 'en'`)
  await db.execute(sql`
    UPDATE site_settings_locales SET
      corrections_heading = 'ನಿರ್ಣಾ ಮಾಹಿತಿಯನ್ನು ಸರಿಯಾಗಿಡಲು ಸಹಾಯ ಮಾಡಿ',
      corrections_message = 'ಈ ಜಾಲತಾಣದಲ್ಲಿನ ಮಾಹಿತಿ ಮತ್ತು ಚಿತ್ರಗಳನ್ನು ಸಂಶೋಧನೆ ಮತ್ತು ಗ್ರಾಮಸ್ಥರೊಂದಿಗಿನ ಮಾತುಕತೆಯಿಂದ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ. ಕೆಲವು ವಿವರಗಳು ಅಪೂರ್ಣ ಅಥವಾ ಹಳೆಯದಾಗಿರಬಹುದು. ತಪ್ಪು ಕಂಡುಬಂದರೆ ಅಥವಾ ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ನೀಡಬಹುದಾದರೆ ದಯವಿಟ್ಟು ನಮಗೆ ತಿಳಿಸಿ.',
      corrections_whatsapp_button = 'ವಾಟ್ಸಾಪ್',
      corrections_email_button = 'ಇಮೇಲ್',
      corrections_ok_button = 'ಸರಿ',
      corrections_box_heading = 'ಈ ಪುಟದಲ್ಲಿ ತಪ್ಪು ಕಂಡಿತೇ?',
      corrections_box_text = 'ನಮಗೆ ತಿಳಿಸಿ, ನಾವು ಸರಿಪಡಿಸುತ್ತೇವೆ.',
      corrections_message_template = '"{page}" ಪುಟಕ್ಕೆ ತಿದ್ದುಪಡಿ: {url}'
    WHERE _locale = 'kn'`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "article_view_picture_label";
  ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "article_download_label";
  ALTER TABLE "pages_blocks_news_portal_locales" DROP COLUMN "article_close_label";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "article_view_picture_label";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "article_download_label";
  ALTER TABLE "_pages_v_blocks_news_portal_locales" DROP COLUMN "article_close_label";
  ALTER TABLE "site_settings" DROP COLUMN "corrections_enabled";
  ALTER TABLE "site_settings" DROP COLUMN "corrections_whatsapp_number";
  ALTER TABLE "site_settings" DROP COLUMN "corrections_email";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_heading";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_message";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_whatsapp_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_email_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_ok_button";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_box_heading";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_box_text";
  ALTER TABLE "site_settings_locales" DROP COLUMN "corrections_message_template";`)
}
