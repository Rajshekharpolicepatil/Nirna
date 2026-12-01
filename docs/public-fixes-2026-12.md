# Public-page fixes and environment isolation — December 2026

Milestone after the Phase 3 release. Branch `milestone/public-fixes`, started from `1c95605` (the commit
live on production on 30 November 2026). Nothing here is live until the release steps at the end are
approved and run.

## 1. Environments

| Environment | Database (Neon branch) | Secrets | Email | Daily news/account run | Uploads |
|---|---|---|---|---|---|
| Production | `production` | own `PAYLOAD_SECRET`, `PREVIEW_SECRET` | Gmail SMTP | Vercel Schedule → `/api/news-sync` with `CRON_SECRET` | public photos: `BLOB_READ_WRITE_TOKEN`; private documents: `PRIVATE_BLOB_READ_WRITE_TOKEN` |
| Preview | `preview` (copy of production made 30 Nov 2026) | own `PAYLOAD_SECRET`, `PREVIEW_SECRET` | **off** (no SMTP variables: emails are only written to the log) | **off** (no `CRON_SECRET`: the route refuses every call) | **off** (no Blob tokens: uploads are refused) |
| Local | Docker Postgres (`NIRNA_DB_TARGET=local`) | `.env` | off unless configured | manual only | local disk |

Vercel variables (names and purpose only):

- **Production only:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (production branch), `PAYLOAD_SECRET`, `PREVIEW_SECRET`,
  `NEXT_PUBLIC_SERVER_URL`, `NEXT_PUBLIC_SITE_URL`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_REPLY_TO`,
  `EMAIL_NOTIFY_TO`, `GNEWS_API_KEY`, `CRON_SECRET`, `PRIVATE_BLOB_READ_WRITE_TOKEN`.
- **Production and Development:** `BLOB_READ_WRITE_TOKEN` (public photo store).
- **Preview only:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (preview branch), `PAYLOAD_SECRET`, `PREVIEW_SECRET`
  (both newly generated for Preview).

Why `NEXT_PUBLIC_SERVER_URL` is Production only: Payload's admin sends its API calls to that address. With
the production address on a Preview, an admin opened there would have written to production. Without
it, a Preview's admin uses its own address.

Checked on 30 Nov 2026: a marker written to the Preview database showed on a Preview deployment and
not on production; the Preview admin page holds no production address; Preview's `/api/news-sync`
answers 401. Preview deployments are behind Vercel sign-in.

Still open: the Vercel project is linked to GitHub `SAINATHPOLICEPATIL/Nirna` (production branch
`main`), whose `main` holds old code (`0b39373`). Pushing to that `main` would deploy production. The
Phase 1–3 and milestone commits exist only in the local repository. Reconcile by pushing the branches
to the agreed repository and deciding the production branch — only with the owner's approval.

## 2. What changed (code)

- **Services** (`/[locale]/services`): shows the CMS page "services"; until it exists, the homepage's
  "Resident services" section. The old redirect Services → Places is removed; `/complaints` now leads
  to Services. "Resident services" cards can link to an existing resident page (`service` field:
  complaints, feedback, project suggestions, notifications, my submissions); those pages ask for
  sign-in first.
- **News**: when a language has no published news but the other language has, the empty message
  offers the other language's news through a labelled link (never shown as if translated).
- **Development dashboard**: with no published projects / no approved entries it says so instead of
  showing zeros (a zero total must not read as "the village has no funds").
- One migration: `20261201_044444_public_fixes` (adds three page-block fields and two text fields).

## 3. What changed (content — `pnpm content:public-fixes`)

Changes a field only while it still holds the original seeded text; skips pages with unpublished
changes; safe to repeat. Run after the migration and `pnpm seed` (which creates the "services" page).

- Homepage: resident-services text without "coming soon"; cards open and linked; map count
  "{count} locations on the map" (was "verified locations").
- Temples page: "Temples and Religious Places" wording in heading, introduction, directory, map
  section and suggestion box; the directory lists temple, church and masjid (as its map and the
  detail address `/places/temples/<slug>` already did). Menu label "Temples & Religious Places".
- Methodist Church: category corrected from temple to church (its address does not change).
- Education / Other Facilities: the empty directory explains that complete profiles appear once
  added, and that places already on the map are shown in the map and under Places.
- Village Development: introduction describes what is live and when records appear.
- News page: wording for the other-language link.

New Kannada wording is a first draft and needs editorial review.

## 4. Findings and policies

- **Directory vs map (Education, Facilities):** there are no Facility records yet. The two schools and
  the bus stop were entered as Places (category "public") with linked map markers, so the maps show
  them and the directories (which list Facilities) are empty. Owner decision 30 Nov 2026: keep them
  as Places for now and explain it on the page. To list them in the directories, re-create them as
  Facility records (school / transport) and re-link their map markers.
- **Kannada content:** a record without a name/title in a language is not shown in that language
  (no silent English). Most Places and map markers have no Kannada name yet, and external news
  arrives in English only. Hence fewer Kannada items.
- **Location count:** the homepage number is the number of markers shown on the map *in the selected
  language* (verified coordinates and a name in that language). It is labelled "locations on the map".
- **"Verified":** two different checks exist. *Coordinates verified* (a place may appear on the map)
  and *details verified* (history, festivals and similar sections are shown). The notice "details not
  yet verified" on a place page refers to the second and stays until an editor checks the details.

## 5. Content checklist for the owner

Photos and details (real, approved material only — no stock or unrelated images):

- [ ] Homepage hero photo; About page photos.
- [ ] One photo per place: Basaweshwara Temple, Hanuman Temple, Bhuvaneshwari Devi Temple, Hemareddy
      Mallamma Temple, Methodist Church, Old Masjid, Government High School, Govt Girls High School, Bus Stop.
- [ ] Kannada names for: Methodist Church, Old Masjid, Government High School, Govt Girls High School,
      Bus Stop (Places), and their map markers.
- [ ] Reviewed descriptions; tick "details verified" per section once checked (e.g. Hanuman Temple).
- [ ] Coordinates: confirm and tick "coordinates verified" for places not yet on the map.

Development records (in the admin):

- [ ] Give staff the Finance, Meetings and Announcements permissions they need.
- [ ] Enter real financial years and funding sources; then financial entries (staff submit, Super
      Admin approves).
- [ ] Publish real development projects, Gram Sabha meetings and announcements.
- [ ] Kannada review of the new texts (Meeting, Announcement and Dashboard texts; Services page).
- [ ] Contact, Privacy, Terms and Disclaimer text (links stay hidden until published).

Optional wording (not changed by the script): the Places overview card "Temples" and the Temples
page's document title can be renamed to "Temples & Religious Places" in the admin.

## 6. Release steps (each needs the owner's approval)

1. Fresh Neon backup branch of production.
2. `pnpm migrate` on production (`20261201_044444_public_fixes`).
3. `pnpm seed` on production (fills the two new dashboard texts; creates the "services" page).
4. `pnpm content:public-fixes` on production.
5. Deploy this commit to production; check `/services`, `/complaints`, home, Temples, Education,
   Facilities, `/kn/news`, `/development` in both languages.

Rollback: switch back to the previous deployment; the content changes can be reverted in the admin
(each one is listed above) or by restoring the backup branch.
