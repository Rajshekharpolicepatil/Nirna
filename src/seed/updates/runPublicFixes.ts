/**
 * `pnpm content:public-fixes` — apply the December 2026 public-page content fixes to the database
 * the app is connected to (see publicFixes.ts). Changes only fields that still hold the original
 * seeded text; safe to run again. `CONTENT_DRY_RUN=1` lists the changes without writing anything.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { applyPublicFixes } from './publicFixes'

const payload = await getPayload({ config })
// `payload run` does not pass extra command-line flags to the script, so the dry run is chosen
// with an environment variable: CONTENT_DRY_RUN=1 pnpm content:public-fixes
const dryRun = process.env.CONTENT_DRY_RUN === '1' || process.argv.includes('--dry-run')
console.log(dryRun ? 'DRY RUN — nothing will be written.' : 'WRITING CHANGES.')
await applyPublicFixes(payload, console.log, { dryRun })
process.exit(0)
