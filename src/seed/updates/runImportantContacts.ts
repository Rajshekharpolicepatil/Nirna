/**
 * `pnpm content:important-contacts` — after migration 20261218_important_contacts: creates the
 * Important phone numbers page, the homepage "Need help?" box, the menu and footer links and the
 * five helpline drafts (see importantContacts.ts). Safe to run again.
 * `CONTENT_REVERT=1 pnpm content:important-contacts` removes exactly what it added.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { applyImportantContacts, revertImportantContacts } from './importantContacts'

const payload = await getPayload({ config })
const revert = process.env.CONTENT_REVERT === '1'
console.log(
  revert
    ? 'REMOVING the Important phone numbers content.'
    : 'ADDING the Important phone numbers content.',
)
await (revert ? revertImportantContacts : applyImportantContacts)(payload)
process.exit(0)
