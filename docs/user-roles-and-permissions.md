# NIRNA — User Roles, Authentication & Permissions

Delivered in six phases (November 2026). Payload CMS **3.93.0**, Next.js 16.4.6, Neon PostgreSQL,
Vercel. Everything runs in Payload's own admin panel and the existing public website; no separate
portal, no extra service except an email mailbox (Gmail SMTP).

---

## A. Architecture summary

**Two kinds of sign-in, both Payload's own authentication** (hashed passwords, lockout, sessions):

| Collection | Who | Where they sign in |
|---|---|---|
| `users` | Super Admin, Panchayat Staff, News Reporters | `/admin` (Payload admin) |
| `residents` | Villagers | `/login` on the public website — **never** the admin |

- **Separate cookies**: admin accounts use Payload's `payload-token`; residents use their own
  `nirna-resident-token` (HttpOnly, Secure in production, SameSite=Lax, path `/`, this host
  only). Both can be signed in in one browser without affecting each other; Residents' REST
  auth endpoints (login, logout, refresh, reset) are Payload's own operations with the resident
  cookie (`src/auth/residentCookie.ts`).
- **Sessions**: a sign-in lasts 7 days and is renewed while used (residents: at most once a day),
  so it ends after 7 days of inactivity. Sessions are stored on the account, so sign-out,
  password reset, suspension and "Sign out everywhere" end them **on the server**.
- **Every request reloads the account**, so suspensions, permission changes and expiry dates
  apply to the very next request.
- **Authorization lives in one place**: `src/access/permissions.ts` (staff switches + record
  scope), `src/access/roles.ts` (role and status checks), `src/access/news.ts` (News rules).
  Collections call these from Payload access functions, which Payload runs for the admin, REST,
  GraphQL and Local API (`overrideAccess: false`). Hiding buttons is never the protection.
- **Publishing**: Payload 3.93 has no "publish" permission, so a small save hook
  (`publishGuard`, News `beforeChange`) checks it: publishing, unpublishing or changing live
  content needs **Publish**; otherwise work is saved as a draft.
- **Audit**: one writer (`src/lib/audit`) used by every module; entries are append-only.
- **Email**: an SMTP mailbox (Gmail by default) through Payload's official Nodemailer adapter;
  without the mailbox settings, emails go to the server log only.

## B. Collection changes

| Collection / global | New or extended | What changed |
|---|---|---|
| **Users** | extended | Roles Super Admin / **Panchayat Staff** / Reporter; statuses Invited / Active / Suspended / Expired / Deactivated; **Module permissions** (per module: View, Create, Edit, Publish, Delete + All / Assigned records); access expiry; last status change (reason, when, by whom); last sign-in; invitation stamp; account activity (join to Audit Log); **Articles** (join to News); account actions in the **⋮** menu |
| **Residents** | **new** (auth) | Name, mobile, ward, notification language, notification topics, status (Pending verification / Active / Suspended / Deletion requested / Deleted), deletion request (the Super Admin decides in its fields: Approve / Reject + reason, then Save), pending email change, last sign-in, activity; account actions in the **⋮** menu |
| **Notifications** | **new** | One website-notification collection for staff and residents (category, language, link, read time) |
| **Audit Log** | extended | Platform-wide: module, actor (user / resident / system), record, before/after changes, context, hashed address |
| News, Events, Places, Facilities, Map Locations | extended | "Assigned to" field; access through the central rules; audit hooks; draft history no longer readable by any signed-in account |
| Media | extended | Staff with Create/Edit may upload; everyone manages only their own uploads; audit |
| Pages | extended | Draft history Super Admin only |
| `exports` (plugin) | new | Official import-export plugin: CSV, Super Admin only, never stored |
| `payload-query-presets` | new | Saved list views (Users: Panchayat Staff, News Reporters, Invited, Suspended…; Residents; News: Pending review, External news, Drafts…) |
| **Account Texts**, **Resident Dashboard Texts** | new globals | Every word of the account pages and emails, in Kannada and English (two globals because Postgres reads at most 100 translated texts of one global in a single query) |

No duplicate Users, Media or Audit collections were created.

## C. Permission matrix

**Fixed roles**

| Action | Super Admin | News Reporter | Panchayat Staff | Resident | Public |
|---|---|---|---|---|---|
| Open the admin | ✓ | ✓ | ✓ (only modules they hold) | ✗ | ✗ |
| News: read in admin | all | **all** (others' drafts and external: read-only) | by News switches | published | published |
| News: create / edit / publish / delete | all | **own** articles only (delete = Trash) | by switches + scope | ✗ | ✗ |
| News: restore / delete permanently | ✓ | ✗ | ✗ | ✗ | ✗ |
| Featured / announcement | ✓ | ✗ | News → Publish | ✗ | ✗ |
| Events, Places, Facilities, Map | ✓ | ✗ | by switches + scope | published | published |
| Media | all | own uploads | own uploads (if Create/Edit somewhere) | view | view |
| News sources, sync, API keys | ✓ | ✗ | ✗ | ✗ | ✗ |
| Staff / reporter / resident accounts | ✓ | own profile | own profile | own profile | ✗ |
| Permissions, statuses, expiry, assignments | ✓ | ✗ | ✗ | ✗ | ✗ |
| Audit log, exports | ✓ | ✗ | ✗ | ✗ | ✗ |
| Saved list views | all; shares them | shared News views + own private ones | same as reporters, if they hold a News switch | ✗ | ✗ |
| Notifications | own | own | own | own | ✗ |

**Staff switches** (per module, independent; nothing implies anything else):
View · Create · Edit · Publish · Delete, plus record scopes (see section K). An
assignment never grants a switch the person does not hold. New records made by an "assigned only"
staff member are assigned to them.

## C2. How visitors find sign-in and registration (2026-11-19)

- **Header button** on every page (Header → "Resident sign-in button": labels in both languages,
  can be switched off): **Sign in** for visitors, **My account** with the number of unread
  notices for a signed-in resident. On phones it is an icon next to the menu, and the menu ends
  with **Sign in** and **Create account** buttons.
- **Home page section "Resident services"** (a page block, editable or movable in the CMS): what
  a free account gives (notices and alerts now; complaints, feedback and project ideas marked
  "Coming soon"), with **Create free account** and **Sign in** — or **Open my account** for a
  signed-in resident.
- Public pages stay pre-built and fast: the header learns "signed in or not" from a harmless
  cookie `nirna-resident=1` (no personal data, set and removed together with the real HTTP-only
  sign-in cookie), then asks `/api/residents/account-summary` for the unread count. A leftover
  hint without a valid sign-in is removed automatically.

## D. Route and API changes

| Route / endpoint | Purpose |
|---|---|
| `/{kn,en}/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Resident sign-in and account recovery |
| `/{kn,en}/resident/dashboard`, `/resident/profile`, `/resident/notifications` | Resident Dashboard: one frame for all three (welcome banner with Sign out; menu Overview · Notifications · Account settings — a side menu on computers, tabs on phones). Overview: reminders (e.g. add mobile and ward), unread / language / account boxes, latest notices with **Mark all as read**, details, and the village services marked "Coming soon" |
| `/{kn,en}/confirm-email` | Confirm a new email address |
| `/admin/reset/:token` (Payload's own) | Staff/reporter invitation: choose a password |
| `/api/residents/*` (Payload) | Resident auth API; **create is closed** (registration only through the website form) |
| `GET /api/residents/account-summary` | For the page header only: `{ signedIn, unread }` for this browser's resident sign-in (nothing else; never cached) |
| `/api/notifications`, `/api/exports`, `/api/payload-query-presets` (Payload) | Own notifications; Super Admin exports; saved views (see the table above) |
| `GET /api/news-sync` (existing, 6:00 AM) | Now also runs the daily account check: expired staff, 7-day reminders, audit retention |
| Server actions | `actions/account.ts` (resident sign-in etc.), `actions/residentAccount.ts` (dashboard), `actions/accountAdmin.ts` (Super Admin's account **⋮** menu), `actions/newsAdmin.ts` (Sync now) — each checks the session on the server |

## E. Database changes

One migration for the milestone: **`20261117_162041_roles_and_permissions`**.

- New tables for Residents, Notifications, permissions rows, exports/imports (plugin), saved
  views, the two text globals; new columns on Users, Audit Log and the module collections.
- Added on 2026-11-19 (same migration, still one per milestone): the **Resident services** page
  block (`pages_blocks_resident_services*` and its version tables), the header's sign-in button
  (`header.account_show`, `header_locales`) and 19 Resident Dashboard texts
  (`resident_dashboard_texts_locales.account_area_*`). Checked again on a fresh throwaway
  database: no schema difference left, and identical to the development database (2,179
  columns, 140 enums, 885 indexes).
- **Hand-added data safety** (reviewed line by line):
  - any old "resident"-role user becomes a *deactivated* reporter (record kept, no access);
  - "inactive" accounts become "deactivated";
  - old News audit entries are copied into the new general columns before the old ones are
    dropped — no history lost.
- Verified on a throwaway database with production-shaped data (Super Admin, an old resident
  account, an inactive reporter, News audit entries): the results were as above, and the
  migrated schema was **identical** to the development database (2,085 columns, 138 enums,
  856 indexes).

## F. Security implementation

- **Server-side only**: access functions + save hooks; `overrideAccess: false` everywhere a
  person acts; server actions find the person from the session, never from a browser-sent ID.
- **Residents can never act as staff**, even with the same ID number (role checks require a
  Users account).
- **Passwords**: hashed by Payload; nobody (including the Super Admin) can read them, password
  reset tokens, email-change token hashes or registration keys. Invitations replace the typed
  password with a random one nobody knows.
- **Invitations / resets / email changes**: single-use, expiring links (72 h / 60 min / 24 h);
  resending replaces the old link.
- **Lockout**: 5 wrong passwords → 15 minutes per account; plus 10 failed sign-ins per network
  address per 15 minutes — on the website form and on Payload's own login API (staff and residents).
- **Email and password changes** by residents only through the website forms (current password
  required; new email verified first); a direct API call is refused.
- **Forms** post their data (an early submit never puts a password in the address bar).
- **Field checks** (website account forms; the same rules in the browser and on the server, with a
  message under each wrong field in Kannada or English, wording in Account Texts → Messages):
  name = letters of any script, spaces, `.` `'` `-`, 2–120 characters; email = a real-looking
  address; mobile (optional) = Indian 10-digit number starting 6–9, with or without +91 / 0,
  stored as `+91XXXXXXXXXX`; password = at least 8 characters (a short sentence is fine), not a
  common password, a simple pattern (12345678, aaaaaaaa, qwertyui) or the person's own name or
  email; "confirm password" must match. A registration sent within 3 seconds of opening the page
  is asked to be sent again (it used to be dropped silently).
- **Forgot password / registering again**: the page shows the same message for every address
  (with the address typed, so typos are visible) — nobody can find out who has an account. The
  EMAIL tells the mailbox owner what applies: a reset link, or "no account uses this address" (with
  a link to register); for a repeat registration, a fresh confirmation link or "you already have an
  account". Limits: 5 reset requests per network address per hour, 3 reset links per account per
  hour (plus Payload's own 15 seconds), 1 "no account" note per address per hour, 2 repeat-registration
  emails per address per hour. Addresses without an account are never stored — the Audit Log keeps
  only a one-way code.
- **Sessions** end on suspension, deletion, password reset and "Sign out everywhere".
- **Draft history** (versions) is closed to everyone without View rights — Payload's default
  would have let any signed-in account read drafts.
- **Audit**: append-only, Super Admin read-only; secrets removed; approved resident deletions
  also scrub the resident's details from earlier entries; retention 3 years (configurable).
- **Approved deletion** (one save): name, email, mobile, ward, the resident's reason, any pending
  email change and the registration network key are erased; no password is left; sessions end.
- **Headers**: nosniff, strict referrer, same-origin framing, camera/microphone off; no
  "X-Powered-By". Server uploads capped at 10 MB; images and PDF only (no SVG/scripts).

## G. Testing report

All tests run on the **local Docker database** — never Neon.

| Suite | Result |
|---|---|
| Typecheck, lint | clean |
| Unit (Vitest) | **71 passed** |
| Integration (Vitest, Payload Local API) | **166 passed** (15 files) |
| Browser — phone (Pixel 7) | **50 passed**, 3 skipped (by design), full single-worker run |
| Browser — desktop (Chrome) | **63 passed**, 1 skipped (by design), full single-worker run |

**Note**: this computer was under heavy load during testing (Sophos antivirus scanning, load
average 9–12). Earlier *parallel* desktop runs had timeouts while creating test data (not wrong
results); the final full run uses one worker and passed completely. One of those runs revealed the
address-bar issue described below, which was fixed before the final run.

**The nine mandatory areas**

| # | Area | Where tested | Status |
|---|---|---|---|
| 1 | Super Admin manages all; cannot retrieve passwords/secrets | `permissions.int`, `user-management.int`, `auth.int`; **real HTTP**: `roles-security.e2e` (no hash, salt, tokens, email-change hash or registration key in responses) | ✅ |
| 2 | Five permissions independent | `permissions.int` (View-only, Create-only, Edit-only, Publish-only, Delete-only, cross-module, live changes, no self-grant); real HTTP + GraphQL in `roles-security.e2e` | ✅ |
| 3 | All records / Assigned only, incl. direct URLs and API | `permissions.int` (events + news); real HTTP in `roles-security.e2e` | ✅ |
| 4 | Reporter ownership | `news-permissions.int`, `permissions.int`, `reporter.e2e`, `api-access.e2e` | ✅ |
| 5 | Resident privacy (profile, notifications, manipulated IDs) | `resident-dashboard.int`; real HTTP in `roles-security.e2e`. *Complaints, feedback, suggestions and private attachments do not exist yet — to be tested when those modules are built.* | ✅ (existing data) |
| 6 | Suspended / expired; reactivation restores permissions | `auth.int`, `user-management.int`; valid-token refusal over HTTP in `roles-security.e2e` | ✅ |
| 7 | Publishing permissions | `permissions.int` (drafts collections + News), `news-permissions.int`; HTTP/GraphQL in `roles-security.e2e` | ✅ |
| 8 | Audit accuracy and protection | `audit-trail.int` (actor, action, record, time, before/after, assignment context, no secrets, tamper-proof, retention); failed admin sign-in over HTTP in `api-access.e2e` | ✅ |
| 9 | API bypass (REST, GraphQL, server actions, route handlers, Local API) | `roles-security.e2e`, `api-access.e2e`, all `*.int` (Local API), `news-sync-all.int` (route handler). Server actions are thin wrappers that re-check the session; their logic is tested directly. | ✅ |

**Problems the tests found and that were fixed** (selection): Kannada word-match in news
import; a failed audit write could undo a save; sign-in transactions deadlocking with status
updates; sign-out not reaching the server on other addresses; staff with Delete unable to
trash; drafts readable by any signed-in account; any account able to unlock others; the Super
Admin able to read an email-change token hash and a registration key; **an early "Sign in" could
put the password in the address bar** (forms now POST). The pre-release review then found and
fixed: version history ignoring the staff record scope (News) or failing (other modules);
Delete-only staff able to change News while trashing; the per-address sign-in limit being
avoidable through Payload's own login API (now enforced there too, admin included); a deleted
resident's email left in failed-sign-in entries; off-site notification links; the Super Admin
deleting others' notifications; a full account save on every sign-in; and re-registration not
resending a lost verification email (`review-fixes.int`).

## H. Environment variables (values never shown)

| Name | Needed for | Where |
|---|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon (existing) | Vercel |
| `PAYLOAD_SECRET`, `PREVIEW_SECRET` | existing | Vercel |
| `NEXT_PUBLIC_SERVER_URL` / `NEXT_PUBLIC_SITE_URL` | links in emails, origin checks (existing) | Vercel |
| `BLOB_READ_WRITE_TOKEN` | media (existing) | Vercel |
| `CRON_SECRET`, `GNEWS_API_KEY` | daily run, news (existing) | Vercel |
| **`SMTP_USER`** | the Gmail address that sends the emails | Vercel and `.env.local` — **to add** |
| **`SMTP_PASS`** | that account's 16-character Google **App Password** (not the normal password) | Vercel and `.env.local` — **to add** |
| `SMTP_HOST`, `SMTP_PORT` | only for a mail server other than Gmail (default `smtp.gmail.com`, `465`; `587` uses STARTTLS) | Vercel and `.env.local` |
| `EMAIL_FROM` | sender shown to people, `Name <address>` (optional; default `NIRNA Digital Village <SMTP_USER>` — Gmail only sends as its own address or an alias added in Gmail) | Vercel and `.env.local` |
| `EMAIL_REPLY_TO` | where replies go (optional) | Vercel and `.env.local` |
| `EMAIL_NOTIFY_TO` | office address(es) for notices — new suggestions, deletion requests, news sync problems (scheduled runs), staff access ending; several separated by commas (optional) | Vercel and `.env.local` |
| `AUDIT_RETENTION_DAYS` | optional (default 1095) | Vercel |

## I. Deployment instructions

1. **Email first**: on the Google account that will send the emails, turn on 2-Step
   Verification and create an **App Password** (Google Account → Security → App passwords).
   Add `SMTP_USER` (the Gmail address) and `SMTP_PASS` (the App Password), and optionally
   `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EMAIL_NOTIFY_TO`, in Vercel → Production. Emails are sent on
   the live site and on a developer's computer alike; addresses reserved for tests (`.local`,
   `.test`, `.invalid`, `example.com`…) are never emailed (`src/email/adapter.ts`). A personal
   Gmail account sends about 500 emails a day (Google Workspace about 2,000).
2. Commit the work.
3. **Back-up point**: note the time; Neon's point-in-time restore can return to it.
4. Run the migration against Neon: `pnpm migrate` (it applies only
   `20261117_162041_roles_and_permissions`; check with `pnpm migrate:status` first).
5. Run the seed against Neon: `pnpm seed` — it only **adds** what is missing (account texts in
   both languages, saved views, the header's sign-in button labels, and the home page's
   **Resident services** section right after the village numbers — skipped if the home page has
   unpublished changes); it never overwrites existing content.
6. Deploy to production (`vercel deploy --prod`).
7. Check: the header's **Sign in** button and the home page's Resident services section,
   `/kn/login`, `/en/register` (send yourself a test registration), the Resident Dashboard, the
   admin's User Management group, an invitation to a test staff email, and the Audit Log.

## J. Outstanding / manual items

- **Gmail mailbox** and its App Password in Vercel (until then, no real emails are sent).
- **Complaints, Panchayat Feedback, Project Suggestions, Meetings/RSVP** modules do not exist
  yet; the Resident Dashboard shows them as "not open yet" and the notification helper is ready
  for them. Their privacy tests (area 5) follow when they are built.
- **Profile photos** for residents need private file storage (not set up).
- **Videos**: Media accepts images and PDF only.
- **Excel**: exports are CSV (opens in Excel/Sheets); the official plugin has no .xlsx.
- **10 MB cap** applies to uploads through the server; direct-to-Blob uploads are not capped by it.
- **Staff password set-up** uses Payload's own "Reset password" screen wording.
- The admin uses only Payload's own screens (2026-11-18): dashboard widgets, lists with saved
  views and Group by, Trash, join tables and the document **⋮** menu. The former custom screens
  (`/admin/news`, `/admin/reporters`, `/admin/reporter`) and their stylesheet were removed; their
  addresses forward to the matching Payload screens (see `docs/news-management.md`).
- Next.js was upgraded 16.4.1 → **16.4.6** (published security fix, same 16.4 line); build and
  all tests passed afterwards.

## K. User Management milestone (December 2026)

- Each module row now has **Records they can see** and **Records they can change**, each set to
  Assigned / Department / Selected records / All.
- **Permission presets** fill a staff member's switches in one step.
- A **delegated password reset** lets permitted staff set a new password for others.
- Staff without Publish get **Submit for review**; the Super Admin has **Content Management**.
- **Delete** for non-Super-Admins moves items to the **Trash**; only the Super Admin restores or
  deletes permanently.
- News uses **Payload drafts**.
- Migration: `20261205_183638_user_management`.
- Details: `docs/user-management-2026-12.md`.
