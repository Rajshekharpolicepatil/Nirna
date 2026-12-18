import * as migration_20261110_101935_initial from './20261110_101935_initial';
import * as migration_20261110_105849_content_collections from './20261110_105849_content_collections';
import * as migration_20261110_105901_localize_media_alt from './20261110_105901_localize_media_alt';
import * as migration_20261110_115137_pages_and_website_globals from './20261110_115137_pages_and_website_globals';
import * as migration_20261110_125047_about_and_map_pages from './20261110_125047_about_and_map_pages';
import * as migration_20261112_044930_media_blob_storage from './20261112_044930_media_blob_storage';
import * as migration_20261113_134558_seo_fields from './20261113_134558_seo_fields';
import * as migration_20261114_163328_places_and_news from './20261114_163328_places_and_news';
import * as migration_20261117_162041_roles_and_permissions from './20261117_162041_roles_and_permissions';
import * as migration_20261122_053719_resident_services from './20261122_053719_resident_services';
import * as migration_20261122_091737_religious_places_and_password_labels from './20261122_091737_religious_places_and_password_labels';
import * as migration_20261130_035358_phase3_panchayat_development from './20261130_035358_phase3_panchayat_development';
import * as migration_20261201_044444_public_fixes from './20261201_044444_public_fixes';
import * as migration_20261205_183638_user_management from './20261205_183638_user_management';
import * as migration_20261207_061700_names_and_resident_mobile from './20261207_061700_names_and_resident_mobile';
import * as migration_20261211_043205_permission_sets_pages_village_profile from './20261211_043205_permission_sets_pages_village_profile';
import * as migration_20261211_090439_roles_their_records from './20261211_090439_roles_their_records';
import * as migration_20261211_104625_roles_places_jioaicloud_link from './20261211_104625_roles_places_jioaicloud_link';
import * as migration_20261211_131010_resident_jioaicloud_card from './20261211_131010_resident_jioaicloud_card';
import * as migration_20261214_074423_village_updates_achievers from './20261214_074423_village_updates_achievers';
import * as migration_20261215_030635_event_page from './20261215_030635_event_page';
import * as migration_20261215_041721_media_folders from './20261215_041721_media_folders';
import * as migration_20261215_071813_kannada_village_name from './20261215_071813_kannada_village_name';
import * as migration_20261215_092002_pwa_install from './20261215_092002_pwa_install';
import * as migration_20261216_143717_content_expiry from './20261216_143717_content_expiry';
import * as migration_20261216_151616_event_expiry from './20261216_151616_event_expiry';
import * as migration_20261217_051527_posters_and_corrections from './20261217_051527_posters_and_corrections';
import * as migration_20261218_070317_important_contacts from './20261218_070317_important_contacts';
import * as migration_20261218_085746_village_calendar from './20261218_085746_village_calendar';

export const migrations = [
  {
    up: migration_20261110_101935_initial.up,
    down: migration_20261110_101935_initial.down,
    name: '20261110_101935_initial',
  },
  {
    up: migration_20261110_105849_content_collections.up,
    down: migration_20261110_105849_content_collections.down,
    name: '20261110_105849_content_collections',
  },
  {
    up: migration_20261110_105901_localize_media_alt.up,
    down: migration_20261110_105901_localize_media_alt.down,
    name: '20261110_105901_localize_media_alt',
  },
  {
    up: migration_20261110_115137_pages_and_website_globals.up,
    down: migration_20261110_115137_pages_and_website_globals.down,
    name: '20261110_115137_pages_and_website_globals',
  },
  {
    up: migration_20261110_125047_about_and_map_pages.up,
    down: migration_20261110_125047_about_and_map_pages.down,
    name: '20261110_125047_about_and_map_pages',
  },
  {
    up: migration_20261112_044930_media_blob_storage.up,
    down: migration_20261112_044930_media_blob_storage.down,
    name: '20261112_044930_media_blob_storage',
  },
  {
    up: migration_20261113_134558_seo_fields.up,
    down: migration_20261113_134558_seo_fields.down,
    name: '20261113_134558_seo_fields',
  },
  {
    up: migration_20261114_163328_places_and_news.up,
    down: migration_20261114_163328_places_and_news.down,
    name: '20261114_163328_places_and_news',
  },
  {
    up: migration_20261117_162041_roles_and_permissions.up,
    down: migration_20261117_162041_roles_and_permissions.down,
    name: '20261117_162041_roles_and_permissions',
  },
  {
    up: migration_20261122_053719_resident_services.up,
    down: migration_20261122_053719_resident_services.down,
    name: '20261122_053719_resident_services',
  },
  {
    up: migration_20261122_091737_religious_places_and_password_labels.up,
    down: migration_20261122_091737_religious_places_and_password_labels.down,
    name: '20261122_091737_religious_places_and_password_labels',
  },
  {
    up: migration_20261130_035358_phase3_panchayat_development.up,
    down: migration_20261130_035358_phase3_panchayat_development.down,
    name: '20261130_035358_phase3_panchayat_development',
  },
  {
    up: migration_20261201_044444_public_fixes.up,
    down: migration_20261201_044444_public_fixes.down,
    name: '20261201_044444_public_fixes',
  },
  {
    up: migration_20261205_183638_user_management.up,
    down: migration_20261205_183638_user_management.down,
    name: '20261205_183638_user_management',
  },
  {
    up: migration_20261207_061700_names_and_resident_mobile.up,
    down: migration_20261207_061700_names_and_resident_mobile.down,
    name: '20261207_061700_names_and_resident_mobile',
  },
  {
    up: migration_20261211_043205_permission_sets_pages_village_profile.up,
    down: migration_20261211_043205_permission_sets_pages_village_profile.down,
    name: '20261211_043205_permission_sets_pages_village_profile',
  },
  {
    up: migration_20261211_090439_roles_their_records.up,
    down: migration_20261211_090439_roles_their_records.down,
    name: '20261211_090439_roles_their_records',
  },
  {
    up: migration_20261211_104625_roles_places_jioaicloud_link.up,
    down: migration_20261211_104625_roles_places_jioaicloud_link.down,
    name: '20261211_104625_roles_places_jioaicloud_link',
  },
  {
    up: migration_20261211_131010_resident_jioaicloud_card.up,
    down: migration_20261211_131010_resident_jioaicloud_card.down,
    name: '20261211_131010_resident_jioaicloud_card',
  },
  {
    up: migration_20261214_074423_village_updates_achievers.up,
    down: migration_20261214_074423_village_updates_achievers.down,
    name: '20261214_074423_village_updates_achievers',
  },
  {
    up: migration_20261215_030635_event_page.up,
    down: migration_20261215_030635_event_page.down,
    name: '20261215_030635_event_page',
  },
  {
    up: migration_20261215_041721_media_folders.up,
    down: migration_20261215_041721_media_folders.down,
    name: '20261215_041721_media_folders',
  },
  {
    up: migration_20261215_071813_kannada_village_name.up,
    down: migration_20261215_071813_kannada_village_name.down,
    name: '20261215_071813_kannada_village_name',
  },
  {
    up: migration_20261215_092002_pwa_install.up,
    down: migration_20261215_092002_pwa_install.down,
    name: '20261215_092002_pwa_install',
  },
  {
    up: migration_20261216_143717_content_expiry.up,
    down: migration_20261216_143717_content_expiry.down,
    name: '20261216_143717_content_expiry',
  },
  {
    up: migration_20261216_151616_event_expiry.up,
    down: migration_20261216_151616_event_expiry.down,
    name: '20261216_151616_event_expiry',
  },
  {
    up: migration_20261217_051527_posters_and_corrections.up,
    down: migration_20261217_051527_posters_and_corrections.down,
    name: '20261217_051527_posters_and_corrections',
  },
  {
    up: migration_20261218_070317_important_contacts.up,
    down: migration_20261218_070317_important_contacts.down,
    name: '20261218_070317_important_contacts',
  },
  {
    up: migration_20261218_085746_village_calendar.up,
    down: migration_20261218_085746_village_calendar.down,
    name: '20261218_085746_village_calendar'
  },
];
