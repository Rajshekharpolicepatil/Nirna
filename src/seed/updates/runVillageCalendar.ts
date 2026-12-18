/**
 * `pnpm content:village-calendar` — after migration 20261218_village_calendar: creates the Village
 * calendar page, the homepage "Coming up" strip and the menu and footer links (see
 * villageCalendar.ts). Safe to run again.
 * `CONTENT_REVERT=1 pnpm content:village-calendar` removes exactly what it added.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { applyVillageCalendar, revertVillageCalendar } from './villageCalendar'

const payload = await getPayload({ config })
const revert = process.env.CONTENT_REVERT === '1'
console.log(
  revert ? 'REMOVING the Village calendar content.' : 'ADDING the Village calendar content.',
)
await (revert ? revertVillageCalendar : applyVillageCalendar)(payload)
process.exit(0)
