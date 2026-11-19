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

(Panchayat Staff get News rights only through their News switches — see `docs/user-roles-and-permissions.md`.)

| | Super Admin | Active reporter | Public |
|---|---|---|---|
| Read published news | ✓ | ✓ | ✓ |
| Read drafts / pending (admin) | all | **all** (others' and external: read-only) | ✗ |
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

## Screens (all Payload's own admin screens — no custom pages or styles)

- **Dashboard** (`/admin`): Payload's dashboard widgets. Super Admin: **Accounts** and
  **News overview** (pending review, published, drafts, unpublished, Trash, sources, sync
  history); reporters: **My articles** (their own drafts, published, unpublished, Trash and
  "Write a new article"). Every count is a link into the filtered list. Everyone also has
  Payload's own collection cards. Each person can rearrange, resize, add or remove widgets
  ("Dashboard ▾ → Edit"); Payload marks dashboard widgets as experimental.
- **News list** (`/admin/collections/news`): Payload's list with search, filters, columns, sort,
  paging, **Group by** (e.g. Status or News Origin) and bulk **Edit / Delete**. Saved views
  ("Select Preset"): All news, Reporter & NIRNA news, External news, Pending review, Published,
  Drafts, Unpublished — shared by the Super Admin. Reporters and staff with a News switch see
  these and may keep private views of their own ("Only me"); only the Super Admin can share a
  view or change a shared one.
- **Approve / reject external items**: open the item (or tick several and use **Edit**) and set
  Status to **Published** (approve) or **Archived** (reject).
- **Trash** (`/admin/collections/news/trash`): Payload's Trash. Delete moves articles here;
  **Restore** (Super Admin; comes back *Unpublished*) or **Delete** permanently. Payload's
  delete dialog also offers "Skip trash and delete permanently" to the Super Admin.
- **On a phone**, Payload's list puts the selection bar under the table, offers bulk Delete only
  to the Super Admin and has no bulk Restore. Use the article's own page instead: **⋮ → Delete**
  (moves it to the Trash), and in the Trash open the article → **Restore** (Super Admin).
- **News Sources** and **Sync History**: Payload lists, with **Sync now** above the table.
- **Reporters**: the **Users** list (saved view "News Reporters"); each account page lists the
  person's **Articles**. Account actions (resend invitation, password-reset email, sign out
  everywhere) are in the account's **⋮** menu.
- Old addresses forward: `/admin/news` → News list, `/admin/reporters` → Users (reporters),
  `/admin/reporter`, `/reporter`, `/reporter/dashboard` → `/admin`.
- Admin lists show each article in the admin's content language (Locale switch at the top);
  an article written only in English shows "<No Title>" while Kannada is selected (§7.4: missing
  Kannada text is shown as missing).
- **Public**: `/news`, `/news/nirna|bidar|karnataka|india`, `/news/<article>`.

## External news collection

1. **Schedule**: Vercel Schedules calls `GET /api/news-sync` daily at 06:00 Asia/Kolkata
   (`vercel.json`; Hobby may start it up to 15 min later). Requires `CRON_SECRET` (≥ 16 chars) —
   Vercel sends it automatically; without it the endpoint refuses everything.
   **Sync Now** (Super Admin) runs the same thing on demand. When a scheduled run has problems,
   the office address (`EMAIL_NOTIFY_TO`) gets an email with the affected sources and a
   link to Sync History (no keys or raw errors in the email).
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

1. As Super Admin: **Users → Create New** (role News Reporter, coverage), then sign in as them
   in a private window: the dashboard shows **My articles**, and the menu only News + Media.
2. As the reporter: **Write a new article** in English and Kannada, save as Draft, then set
   Status to Published — it appears on `/en/news` and `/kn/news` at once. Delete it from the
   News list (tick it → Delete → Confirm): it disappears from the site and shows in the Trash.
3. As Super Admin: **News → Trash → tick it → Restore** (comes back Unpublished), then publish.
4. **News Sources**: open PIB/GNews, read the notes, set "Content use" after checking the terms,
   tick Enabled (and Auto-publish only if you want), then **Sync now** — results appear in
   Sync History; uncertain items are in the "Pending review" saved view → set Status to
   Published (approve) or Archived (reject).
5. Check **Audit Log** shows each step with the right person.

## Not included / to decide

- Photos in visitor suggestions (needs a private Blob store).
- Machine translation of external items (no translation service configured).
- 6:00 PM second daily run (one line in `vercel.json` once the morning run is stable).
- GNews plan: free plan is non-commercial only.
