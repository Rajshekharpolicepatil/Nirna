# NIRNA News Management — how it works

One **News** collection holds every article: those written by NIRNA reporters / the Super Admin
and those collected from approved external sources. `newsOrigin` tells them apart
(`reporter`, `admin`, `external_api`, `official_rss`). Supporting collections hold configuration
and history only: **News Sources**, **Sync History** (`news-sync-logs`) and the **Audit Log**.

## Article status

| Status | Public? | Notes |
|---|---|---|
| Draft | No | Default for new articles |
| Published | **Yes** | Publish date stamped by the server the first time |
| Unpublished | No | Taken down, kept |
| Pending review | No | External items the automatic rules were unsure about |
| Archived | No | e.g. rejected external items |
| Deleted | No | Soft delete (Payload Trash). Restorable by the Super Admin; restores as *Unpublished* |

## Permissions (enforced on the server for admin, REST, GraphQL and server code)

| | Super Admin | Active reporter | Public |
|---|---|---|---|
| Read published news | ✓ | ✓ | ✓ |
| Read drafts / pending / deleted | all | **own only** (not external) | ✗ |
| Create articles | ✓ | ✓ (server sets author + origin; only for their coverage area and the places inside it) | ✗ |
| Feature / mark as announcement | ✓ | ✗ | ✗ |
| Publish directly | ✓ | ✓ (no approval) | ✗ |
| Edit / unpublish | any | **own reporter articles only** | ✗ |
| Delete (to Trash) | any | own only | ✗ |
| Restore / delete permanently | ✓ | ✗ | ✗ |
| Approve / reject external items | ✓ | ✗ | ✗ |
| News Sources, Sync Now, Sync History, Audit Log | ✓ | ✗ | ✗ |
| Manage reporters | ✓ | ✗ (cannot change own role/status/coverage) | ✗ |
| Media Library | all files | upload; edit/delete **own** uploads | view |

Inactive accounts can do nothing — checked on every request, not only at sign-in.
Fields only the Super Admin / server may set: author, origin, publish date, Featured, Announcement, all import data.

## Screens

- **Reporters**: `/admin` → Reporter Dashboard (also `/admin/reporter`, `/reporter/dashboard`).
- **Super Admin**: `/admin/news` (10 tabs) and `/admin/reporters`.
- **Public**: `/news`, `/news/nirna|bidar|karnataka|india`, `/news/<article>`.

## External news collection

1. **Schedule**: Vercel Schedules calls `GET /api/news-sync` daily at 06:00 Asia/Kolkata
   (`vercel.json`; Hobby may start it up to 15 min later). Requires `CRON_SECRET` (≥ 16 chars) —
   Vercel sends it automatically; without it the endpoint refuses everything.
   **Sync Now** (Super Admin) runs the same thing on demand.
2. **Safety**: database lock (one run at a time; crashed runs expire after 10 min), repeated
   schedule deliveries handled once, one retry for temporary failures, duplicate detection.
3. **Per source**: fetch (GNews API or RSS) → common format → language from the headline's
   script → **location** (Nirna/Bidar/Karnataka only when *named*; coverage nests
   Nirna ⊂ Bidar ⊂ Karnataka ⊂ India) → **duplicates** (provider ID, original URL incl. tracking
   variants, publisher + same headline within a day either side, including deleted items; unique fingerprint in the DB)
   → **rules** → save + Sync History + audit entry.
4. **Publish automatically only if**: source enabled and set to auto-publish, its permission is
   known, location confident, publisher + https link present, sensible headline, a date, and the
   language is Kannada or English. Otherwise **Pending Review** (reasons recorded on the article)
   or **excluded** (disabled / not permitted / older than 14 days / outside our areas).
5. **Copyright**: external items keep their publisher attribution and original link; a summary is
   stored only when the source permits it; full text only with explicit permission; publishers'
   images are never downloaded or shown. External items never get a NIRNA author and are always
   labelled "External source" on the site.

**Keys**: `GNEWS_API_KEY` and `CRON_SECRET` live only in server environment variables — never in
the database, the browser, logs or error messages.

**Sources checked on 2026-11-14**: GNews (free plan: non-commercial, 100 requests/day, 12-hour
delay, no Kannada); PIB RSS works but returned Hindi headlines + links only; no working RSS feed
found for the Karnataka Government or Bidar district sites. Both starter sources ship disabled.

## Test coverage (requirements §13 → tests)

| Requirement | Where |
|---|---|
| Super Admin: create/view/edit/publish/unpublish/delete/restore | `tests/int/news.int.spec.ts`, `news-permissions.int.spec.ts`, `tests/e2e/news-admin.e2e.spec.ts` |
| Super Admin: manage reporters, sources, sync logs, Sync Now, pending review | `users.int.spec.ts`, `news.int.spec.ts`, `news-admin.e2e.spec.ts`, `news-sync-all.int.spec.ts` |
| Reporter: every allowed and refused action | `news-permissions.int.spec.ts`, `reporter.e2e.spec.ts`, `api-access.e2e.spec.ts` |
| Reporter cannot change role/status, manage users/sources/sync | `users.int.spec.ts`, `news-permissions.int.spec.ts`, `api-access.e2e.spec.ts` |
| External: API + RSS fetch, normalise, source, location, duplicates, rate limits, errors | `tests/unit/newsSync.test.ts`, `news-sync.int.spec.ts` |
| External: overlap lock, retries without duplicates, permissions, pending, auto-publish, logs, keys | `news-sync.int.spec.ts`, `news-sync-all.int.spec.ts` |
| Public: published only; drafts/unpublished/deleted/pending hidden; private routes | `news.int.spec.ts`, `news-public.e2e.spec.ts`, `api-access.e2e.spec.ts` |
| Public: external vs NIRNA clearly distinguished | `news-public.e2e.spec.ts` |
| Kannada/English, language switcher, missing-language message | `news-public.e2e.spec.ts` |
| Media uploads | `news-permissions.int.spec.ts` |
| Invalid input (headline required, suggestion form) | `news.int.spec.ts`, `tests/unit/suggestion.test.ts` |
| Mobile layout | e2e `mobile` project (Pixel 7) |
| Search and filters | `news-public.e2e.spec.ts`, `news-admin.e2e.spec.ts` |
| Direct REST / GraphQL access | `api-access.e2e.spec.ts` |
| Audit history | `tests/unit/auditNews.test.ts`, `tests/int/audit.int.spec.ts` |

## Manual testing steps (after release)

1. As Super Admin: **Reporters → + Add reporter** (role Reporter, coverage), then sign in as them
   in a private window: you land on the Reporter Dashboard and see only News + Media.
2. As the reporter: **Create New Article** in English and Kannada, Save Draft, then Publish —
   it appears on `/en/news` and `/kn/news` at once. Delete it from the dashboard: confirm, it
   disappears from the site and shows under Deleted Items.
3. As Super Admin: **News Management → Deleted → Restore** (comes back Unpublished), Publish.
4. **News Sources**: open PIB/GNews, read the notes, set "Content use" after checking the terms,
   tick Enabled (and Auto-publish only if you want), then **Sync Now** — results appear in
   Sync History; uncertain items under Pending Review → Approve or Reject.
5. Check **Audit Log** shows each step with the right person.

## Not included / to decide

- Photos in visitor suggestions (needs a private Blob store).
- Machine translation of external items (no translation service configured).
- 6:00 PM second daily run (one line in `vercel.json` once the morning run is stable).
- GNews plan: free plan is non-commercial only.
