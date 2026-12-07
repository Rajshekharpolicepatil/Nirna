# User Management — December 2026

Milestone after the SEO release. It lives on branch `milestone/user-management`, started from `20b20ce`.
Nothing here is live until the release steps at the end have been approved and run.

The owner's specification was received on 2026-12-05, and the proposal was approved the same day with
every recommended answer. The work was built in three stages, each approved on its own: U1 accounts,
U2 review and Trash, U3 News drafts. Everything uses Payload's built-in admin screens. The only custom
pieces sit in Payload's own slots and use Payload's own components: a ⋮ menu item to apply a preset,
the "Submit for review" button, and the Super Admin's ⋮ "Request changes".

## 1. What changes for people using the admin

- **Existing staff keep exactly the access they have now.** Each permission row's single scope is copied to both
  "Records they can see" and "Records they can change".
- **Delete now means "move to Trash"** for everyone except the Super Admin. Only the Super Admin can restore an
  item or delete it permanently. Every move to the Trash, restore and permanent delete is audited.
- **Staff without Publish get "Submit for review"** in place of Publish. A published page keeps showing its live
  version until someone with Publish publishes the revision.
- **News uses drafts.** Saving a published article without publishing it changes nothing on the site. The Status
  field is read-only: it is set by Publish, Unpublish and Delete. The imported-news approval works as before.
- **New accounts start active and get no email.** The Super Admin types the password. "Email an invitation
  instead" is optional and unticked.
- **New admin sections:** Permission presets, and Content Management (5 saved views).

## 2. Accounts (Stage U1)

- **Two record scopes per module:** "Records they can see" (view) and "Records they can change" (create, edit,
  publish, delete). Each is one of: Assigned records, Department, Selected records, All records.
  - If what someone can see is limited, what they can change must use the same limit.
  - Department scope is allowed only on modules that have departments.
  - Finance is always All records (decision D4: only the Super Admin approves).
  - "Selected records" picks records of that module only. Records assigned to the person always count as selected.
  - The scope also applies through parent records: project updates, meeting resolutions, documents.
- **Permission presets**, managed by the Super Admin only. The defaults are Super Admin, News Reporter,
  Panchayat Staff, School Staff and Hospital Staff (approved as Q7).
  - Choosing a preset on a new account copies its role and rows when the account is saved, unless rows were typed by hand.
  - On an existing account, use ⋮ **Apply permission preset**. It shows *Current*, *Preset defaults* and *After applying*, and saves only on confirm.
  - Rows can be adjusted per person afterwards; "Custom" means no preset.
- **Delegated password reset:** "Can reset passwords" plus a list of assigned accounts. Super Admins and the
  delegate themself can't be in that list.
  - A delegate sees only those accounts and themself.
  - They use Payload's own **Change password** button. Every other field is read-only for them, and the server keeps only the new password from their save.
- **Password changes end sessions:** all of them when someone else's password is set, and all except the current one when you change your own.
  Who set it (yourself, the Super Admin, a delegate) is recorded in the audit log.
- **Deleting an account:** an account can't delete itself, and the last active Super Admin is protected. The
  account's content stays.
- **Users list:** search by name or email.
- **Audit:** `account.preset_applied`; changes to delegation settings are logged.
  - A fix to a bug that was already there: a switch changed inside an existing permission row was never logged before. It is now.

## 3. Review, Content Management and Trash (Stage U2)

- **Content covered:** News (authored articles only), Events, Places, Facilities, Map locations, Development
  projects, Meetings, Announcements. Documents get the Trash rules too. Finance keeps its own approval.
- **Review states**, shown in the sidebar: *Pending review*, *Changes requested* (with the Super Admin's note),
  then *settled* by publishing.
  - Submitting sends an admin notice to the Super Admins; requesting changes sends one to the person who submitted. Neither sends email.
  - "Submit for review" is available only once the draft is saved and has no unsaved changes.
- **Content Management** is a read-only list, Super Admin only.
  - One row per piece of content: title, type, state, whether it is live, review note, submitted by, last changed.
  - Sorted with *Pending review* first.
  - Saved views: Pending review, Drafts, Changes requested, Published, In the Trash.
  - Rows are kept up to date by save hooks. `pnpm content:user-management` rebuilds them.
- **Trash:** moving to the Trash needs Delete; restoring and deleting permanently need the Super Admin.
  - News keeps its own "deleted" status as its Trash.
  - A restored article comes back unpublished, never live.
- **Audit:** `record.trashed`, `record.restored`, `content.submitted`, `content.changes_requested`. "Record
  deleted" now means deleted permanently.
- **Notifications:** new category "Content review".

## 4. News drafts (Stage U3)

- News uses Payload drafts, keeping up to 30 versions per article.
  - **Save draft** writes a revision only.
  - **Publish** and **Unpublish** set the editorial status.
  - Every other save, including the import and older tools that set the status directly, keeps the drafts flag in step with the status.
- The editorial status keeps its meaning. Only "published" is public; "pending-review" is an import waiting
  for approval; "deleted" is the Trash.
- Reporters keep Payload's Publish button for their own articles. Staff without News → Publish get "Submit for review".
- Imported news (`external_api`, `official_rss`) stays out of Content Management. It has its own approval.

## 5. Database

- **One migration:** `20261205_183638_user_management`.
  - New tables: permission presets, content index, and the per-user selected records and delegation targets.
  - New columns: view and modify scopes, the review fields on the content collections, `deleted_at` (Trash) where it was missing, and the News drafts columns.
  - New audit, notification and saved-view values.
- **Kept for rollback:** the old `users_permissions.scope` column stays. The new code keeps it in step and never
  wider ("selected" is stored there as "assigned"), so the previous code still runs on the migrated database.
- **News enum swap**, hand-written in both directions: `enum_news_status` is renamed to `enum_news_editorial_status`,
  and the drafts enums are created.
- **Data step:**
  - Every scope is copied to view and modify.
  - `news._status` is set from the editorial status, and each article's newest version becomes its latest.
  - The 5 presets are created.
  - The Content Management index is filled.
- **Follow-up script `pnpm content:user-management`:** safe to repeat; `CONTENT_DRY_RUN=1` previews it.
  - It adds the 5 saved views. A migration can't do this: Postgres won't use a new enum value in the transaction that added it.
  - It creates a version for any News article that has none.
  - It rebuilds the index.
  - **Run it again after any code rollback and redeploy.**

**Rehearsal** on a throwaway local database:
1. The previous code (`git archive 20b20ce`) migrated and seeded the database and added sample content.
2. The new migration ran up, then the follow-up script (dry run, then for real).
3. The previous code ran on the migrated database.
4. The migration ran down, and the previous code ran again.
5. The migration ran up again.

Every step passed. Data was kept, and live pages were unchanged.

## 6. Tests (local Docker database only)

| Suite | Result |
|---|---|
| Typecheck, lint | clean |
| Unit | 174 passed |
| Integration | 363 of 365 passed. The 2 failures are in `seed.int` and were already there: the seed changed in Phase 3 and public-fixes, and this test was never updated. It fails on an empty database too. |
| New integration files | `user-management-accounts.int` (17), `content-workflow.int` (7), `news-drafts.int` (6) |
| Browser checks by hand (U1–U3) | all passed (see the stage notes) |
| Playwright e2e | 304 passed, 0 failed, 28 skipped by design (2026-12-07, desktop and phone, one worker, throwaway local database with the four local Places copied in) |

**Found by the e2e run and fixed before release:**
- "Email an invitation instead" couldn't be ticked. Payload makes virtual fields read-only unless they set `admin.readOnly: false`.
- The admin's Show password button flipped back to hidden when the form re-rendered right after typing. It now remembers its state.
- The News admin test approved imports through the Status field, which has been read-only since Stage U3. It now uses Payload's Publish button.

## 7. Known issues (not part of this milestone)

- Fields inside a sidebar **group or collapsible** don't render anywhere in this admin. This was already true
  before the milestone. Places' "Verification" and Users' "Last status change" are empty because of it. The new
  review fields are plain sidebar fields for this reason.
- The `seed.int` test needs updating.
- The unused Users `facility` field can be dropped once production is checked to hold no values in it.
- The e2e homepage and Places tests need real Places in the local database (the seed creates none).

## 8. Release steps (each one needs the owner's approval) (done 2026-12-07, see section 9)

1. Rehearse on a Neon branch copied from production: migrate, dry-run the script, run the script, check the data.
   Then run the previous code on the migrated copy, then down and up again. Delete the branch afterwards.
2. Preview: migrate the `preview` branch, run the script, deploy a Preview. The owner checks it.
3. Production, away from the 06:00 IST news import:
   1. Make a fresh Neon backup branch.
   2. `pnpm migrate`.
   3. `CONTENT_DRY_RUN=1 pnpm content:user-management`, then run it for real.
   4. `vercel deploy --prod` from a `git archive` of the commit.
   5. Run `pnpm content:user-management` once more, to catch News saved by the old code during the switch.
   6. Do the smoke checks.

**Rollback:**
- First choice: promote the previous deployment. The old code runs on the migrated database. Re-run the script
  before deploying the new code again.
- Database: `pnpm migrate:down`, which was rehearsed. As a last resort, restore the backup branch.

## 9. Release record (2026-12-07)

- **Rehearsal (R1) on a Neon copy of production:**
  - Migration 13.5 s; follow-up script dry run, real run and repeat OK; data consistent.
  - The previous code (`20b20ce`) passed 9/9 checks on the migrated copy and 8/8 after `migrate:down`; up again OK.
  - Found and fixed (`908a2fc`): the follow-up script now also repairs News saved by the previous code (newest
    version not marked current).
  - The rehearsal branch was deleted afterwards.
- **Preview (R2):** the `preview` database was migrated, and Preview `dpl_A3uhWVsCSeuBF46vLfUrRnAr2aoB` (code
  `908a2fc`) passed its checks: it reads only the Preview database, and `/api/news-sync` returns 401. The owner
  gave the go.
- **Production (R3), about 11:17–11:25 IST:**
  1. Backup branch `backup-pre-user-management-2026-12-07` (`br-crimson-flower-b3bvz8xu`).
  2. `pnpm migrate` (10.1 s).
  3. `CONTENT_DRY_RUN=1 pnpm content:user-management` (matched the rehearsal), then the real run (5 views).
  4. `vercel deploy --prod` of `908a2fc`: deployment `dpl_EheGnyNRoZKBEo2ugaJj2EyosfJ9` on nirna.vercel.app.
  5. The script once more (nothing to repair).
- **Smoke checks:**
  - 13 pages answer 200.
  - 63 live News and 9 Places, unchanged; sitemap 43 URLs, unchanged.
  - Content Management and the presets return 403 to the public.
- **Rollback:**
  - Promote `dpl_9TqNVBAPkwLiAuGZdbiB3MEndZwp`. The old code runs on the migrated database. Run
    `pnpm content:user-management` before deploying the new code again.
  - Database: `pnpm migrate:down`, or restore the backup branch (which loses anything written after
    2026-12-07 11:17 IST).
- **Not done:** the branch is not pushed. GitHub `main` still holds old code and auto-deploys; reconciling it
  needs the owner.
