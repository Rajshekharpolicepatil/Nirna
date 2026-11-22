# NIRNA — Resident Services (Phase 2)

Complaints, Panchayat feedback and project suggestions for signed-in residents, handled by
Panchayat staff in Payload's own admin. Built November 2026 in seven reviewed stages (2.1–2.7).
Everything runs in the existing website and admin; no new service.

---

## 1. What residents can do

| Page | Address | What it does |
|---|---|---|
| Complaints | `/{kn,en}/resident/complaints` | Report a problem (category, title, details); see their own complaints |
| Panchayat feedback | `/{kn,en}/resident/feedback` | Send feedback about a Panchayat service |
| Project suggestions | `/{kn,en}/resident/project-suggestions` | Suggest a project or report a delay / quality problem (project name and place are text) |
| My submissions | `/{kn,en}/resident/submissions` | Everything they sent, newest first, 10 a page, filtered by service (also their place suggestions) |
| One submission | `/{kn,en}/resident/submissions/CP-2026-000123` | Status, the Panchayat's replies, history; answer a question, withdraw, rate a resolved complaint, reopen it |
| Notifications | `/{kn,en}/resident/notifications` | Website notices, 20 a page |
| Settings | `/{kn,en}/resident/profile` | Notice topics, and the switch for email copies |

Only **active, signed-in residents** can send or see submissions, and only **their own**: every
query runs with the resident's own access rights. Residents never see internal handling
(assignment, priority, deadlines, overdue flag, staff names, internal notes).

Attachments are **switched off** for all three services until private storage is built and tested.

## 2. Data

| Collection | Holds |
|---|---|
| `resident-submissions` | One record per complaint / feedback / project suggestion (`kind`). Reference `FB-`, `PS-` or `CP-` + year + record number |
| `submission-updates` | Append-only history: replies, information from the resident, internal notes, status changes, reopen and withdrawal reasons |
| `complaint-categories` | Categories, with **Used for** (complaints / feedback), the routing department and the response / resolution days |
| `content-submissions` | Place suggestions (unchanged; now linked to the resident when sent while signed in) |
| `notifications` | Website notices (shared with the rest of the site) |
| `audit-log` | Every step, with the real actor (`submission.*`, `suggestion.reviewed`, `notifications.cleaned`) |

Wording is all in the admin (Kannada and English), in five globals: **Resident Services Texts**,
**Resident Services Notices** (notices + email copies), **Resident Complaints Texts**,
**Resident History Texts**, plus the existing **Account Texts**. `pnpm seed` fills only empty
texts; the Kannada texts are first drafts to be checked.

## 3. Status rules

Enforced on the server for every path (website, admin, REST, GraphQL) by the `TRANSITIONS`
table in `src/lib/residentServices/workflow.ts`.

| From → To | Complaint | Feedback | Project suggestion |
|---|---|---|---|
| Submitted → Under review / Rejected | staff | staff | staff |
| Under review → Assigned | staff | — | — |
| Under review → In progress | staff | — | staff |
| Under review → Needs information | staff | staff | staff |
| Under review → Resolved | — | staff | staff |
| Needs information → Under review | staff or resident (by answering) | same | same |
| Assigned → In progress / Needs information | staff | — | — |
| In progress → Needs information / Resolved | staff | — | staff |
| Resolved → Closed | staff (or the daily check after the reopen period) | staff | staff |
| Resolved → Under review (reopen) | resident, with a reason, within the reopen period, up to the maximum | — | — |
| Any open status → Withdrawn | resident | resident | resident |

Closed, Rejected and Withdrawn are final. Rejecting needs a reason; Resolved needs a reply first;
Assigned needs a department or person. Staff need **Publish** for Resolved, Closed, Rejected and
replies, and **Edit** for the working steps and internal notes. Their scope is all records, the
ones assigned to them, or their department's.

## 4. Complaint deadlines and the daily check

A complaint is routed to its category's department, with deadlines from the category's
**respond within** / **resolve within** days. The existing 6:00 AM job (`/api/news-sync`) runs,
in order: account maintenance → complaint check → retention → news sync.

- **Overdue**: flagged while it is the Panchayat's turn and a deadline has passed; one office
  email lists the newly overdue references.
- **Auto-close**: resolved complaints are closed once the reopen period (Site Settings) ends.

## 5. Notices and email copies

A website notice goes to the resident for: received, status changed, more information needed,
new reply, resolved / answered, closed, not accepted, reopened. Their topic choices apply
(emergency alerts are always delivered), and a notice is never sent twice.

**Email copies (D11)** only for *more information needed*, *new reply* and *resolved /
answered*. An email is sent only when the notice was created, after the change is saved for
good, to an active confirmed account that has not switched them off. It contains the notice title
and a link — never the submission's text. Addresses reserved for tests are never emailed.
**Live delivery is not yet verified** (needs an approved test inbox).

## 6. Account deletion and retention (approved)

When the Super Admin **approves** a resident's deletion request, in the same database transaction:

| Data | What happens |
|---|---|
| Submission's link to the resident | Removed (admin shows it as from a Deleted resident; **Anonymised on** is set) |
| What the resident wrote (title, description, project name and place, rating comment, their history entries) | Replaced with "Removed at the resident's request" |
| Kind, category, status, dates, reference, department, rating number, outcome | Kept (statistics) |
| Staff replies and internal notes | Kept |
| Their notifications | Deleted |
| Their place suggestions | Link removed; name and contact cleared |
| Audit log | Kept; one `submission.anonymised` entry per record; personal details already scrubbed |

**Retention** (daily check, `src/lib/residentServices/privacy.ts`):

- Closed, rejected and withdrawn submissions are **anonymised** (as above, "Removed after the
  retention period") **3 years** after closing — a setting in Site Settings → Resident Services.
  They are never deleted.
- Residents' read notifications are removed after 12 months; unread ones after 24 months.
  Staff notifications are not touched.
- Each submission is anonymised in its own database transaction: if one fails, it is left
  exactly as it was (logged) and tried again the next day.
- The audit log keeps its own setting (`AUDIT_RETENTION_DAYS`, 3 years by default).

## 7. Database migration

All Phase 2 schema changes are in **one** migration, `src/migrations/*_resident_services.ts`. It
only adds tables, columns, list values and indexes (plus a backfill that marks existing
categories as used for complaints); nothing in its UP part drops or deletes data. It has been
tested only on throwaway local databases.

**Production (Neon) — not applied. Only with the owner's explicit approval:**

1. Take a fresh Neon backup branch.
2. Apply it with `pnpm migrate` against production once. If the Vercel project's build command
   is `pnpm migrate && pnpm build` (set in the Vercel dashboard, not in this repository),
   deploying applies it automatically — check the setting before deploying.
3. Run `pnpm seed` (fills empty texts only) or fill the five text globals in the admin.
4. Check the Kannada wording, the categories' **Used for** and departments, and Site Settings →
   Resident Services.

The DOWN part is only for a database with no Phase 2 data yet; after that, recover from the backup.

## 8. Tests

| Suite | Files |
|---|---|
| Unit | `tests/unit/residentServicesWorkflow.test.ts` (every transition, references, deadlines, overdue) |
| Integration | `tests/int/resident-submissions`, `-feedback`, `-projects`, `-complaints`, `-notices`, `-privacy` |
| Browser (desktop and phone) | `tests/e2e/resident-feedback`, `-projects`, `-complaints`, `-submissions`, `-notices` |

All tests run on the local Docker database only (forced in `vitest.setup.ts` and
`playwright.config.ts`). Build locally with `NEXT_DIST_DIR=.next-build NIRNA_DB_TARGET=local pnpm build`.

## 9. Known limitations

- Attachments are off (needs private storage).
- Live email delivery unverified (needs an approved test inbox).
- No notice when a place suggestion is reviewed; the resident sees the status in My Submissions.
- Kannada texts are first drafts.
- Preview deployments still share production credentials: do not test there until separated.
