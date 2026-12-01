# Google Search Console and technical SEO — December 2026

Branch `seo/search-console`, started from `0dacf5e` (live on production since 1 December 2026: the
public-page fixes `c97d980` plus the separately approved map-panel fix). Nothing here is live until
the release below is approved and run. No database migration, seed or content change.

## 1. Audit (before this branch)

| Requirement | Status | Notes |
|---|---|---|
| `robots.txt` (Next.js `app/robots.ts`) | Correct | Allows the site, keeps `/admin`, `/api/`, `/next/` out, names the sitemap; whole site `Disallow: /` on Preview or when Site Settings › "Hide the whole site" is on. Kept. |
| XML sitemap (`app/sitemap.ts`) | Needed correction | Correct for Pages, News, Places, Facilities: published only, `noindex` and re-pointed pages left out, a language only where the record has a name/title, truthful `lastModified` (`updatedAt`). **Missing:** development projects, finance, Gram Sabha meetings, announcements. |
| Canonical + hreflang, CMS documents (`generateMeta`) | Correct, codes changed | Self-canonical per language, links only to languages that exist, `x-default` = Kannada (where `/` leads) or the only language. hreflang codes were `kn-IN` / `en-IN`; now `kn` / `en`. |
| Canonical + hreflang, development pages | Missing | Projects, finance, Gram Sabha and announcements (lists and records) had a title and description only. |
| Robots on 404 pages | Needed correction | The layout's default `index, follow` appeared next to Next.js's `noindex` (two robots tags). |
| Search results (`?q=`) | Needed correction | Indexable; now `noindex, follow`. Filters and pagination keep the list's canonical. |
| Account and sign-in pages | Correct | `noindex, nofollow`; resident pages also require sign-in (authorization, not robots). |
| Private documents | Correct | Served only through Payload's access-checked file route (private Blob store); not linked publicly, not in the sitemap. |
| Preview deployments | Correct | Behind Vercel sign-in; `noindex` and `robots.txt` `Disallow: /` (`VERCEL_ENV` ≠ production); empty sitemap; canonicals name the production host. |
| `/`, `/kn`, `/en` | Correct | `/` → 307 → `/kn` (default language); `/kn` and `/en` are self-canonical with reciprocal hreflang; `x-default` → `/kn`. |
| Structured data (JSON-LD) | Correct | Valid; WebSite, Organization (site name only), Place (village; geo only when verified), Breadcrumbs, NewsArticle only for NIRNA's own reporting, place types with address/phone only when verified. No government or Panchayat claims. |
| One H1, server-rendered content | Correct | Checked on the main public pages. |
| Google verification | Missing — awaiting owner | No verification file and no meta token on production. The Site Settings field "Google site verification" (meta-tag method) already exists. |
| Imported news in the index | Corrected (owner decision 1 Dec 2026) | All 189 published news items (Preview copy) were imported summaries of other publishers' articles (news API 178, official RSS 11), some not in the page's language. Now `noindex, follow` and out of the sitemap; still readable. See §5. |

## 2. Changes

- `src/i18n/config.ts` — `hreflangCodes` (`kn`, `en`); `<html lang>` keeps `kn-IN` / `en-IN`.
- `src/seo/metadata.ts` — `languageAlternates` shared with the sitemap; `routeMeta` for code-built
  public pages (canonical, hreflang, robots, Open Graph); the layout sends a robots tag only for
  `noindex` (hidden site, Preview), so 404 pages carry Next.js's `noindex` alone.
- `src/seo/availability.ts` — languages a project, meeting or announcement has a title in.
- `src/app/sitemap.ts` — adds `/development/projects`, `/development/finance`, `/gram-sabha`,
  `/announcements` and each published project, published meeting and live (not expired)
  announcement, per language with a title; list dates = newest record's `updatedAt`, none if empty.
- Development pages (`development`, `development/projects`, `projects/[reference]`, `finance`,
  `gram-sabha`, `gram-sabha/[slug]`, `announcements`, `announcements/[slug]`) — `routeMeta`.
  A record without a title in the page's language, and an expired announcement, are `noindex`
  (still readable). Project search (`?q=`) is `noindex`.
- `news/page.tsx` — news search (`?q=`) is `noindex, follow`.
- `news/[slug]/page.tsx` — imported news (`newsOrigin` news API or official RSS) is `noindex, follow`;
  news location pages (`/news/bidar`…) use the shared language links (`kn`/`en`/`x-default`, were
  `kn-IN`/`en-IN` without `x-default`). The sitemap lists NIRNA's own reporting only.
- Tests: `tests/unit/searchConsole.test.ts`, `tests/e2e/seo-search.e2e.spec.ts`; hreflang codes
  updated in `tests/e2e/frontend.e2e.spec.ts`.

## 3. Sitemap (Preview copy of production, 30 Nov 2026, built with this branch)

| Category | en | kn |
|---|---|---|
| Home | 1 | 1 |
| Section and CMS pages (incl. 4 new development pages) | 14 | 14 |
| Religious places | 6 | 4 |
| Other place / facility details | 3 | 0 |
| News articles (NIRNA's own reporting; none published yet) | 0 | 0 |
| Development projects, meetings, announcements | 0 | 0 (none published yet) |
| **Total** | **24** | **19** |

Before this branch the same data gave 232 URLs, 189 of them imported news (now excluded).

Left out on purpose: drafts and unpublished records; `noindex` or re-pointed CMS pages; a language
without a name/title; expired or not-yet-live announcements; unapproved finance entries; imported news; admin,
API, preview routes; sign-in, registration, password and resident pages; filtered, paginated and
search addresses; private documents; Events (no public pages yet).

## 4. Google verification

Method agreed: Google's HTML file for the URL-prefix property `https://nirna.vercel.app/`.
**Status: awaiting the owner's file.** Nothing is invented.

1. In Search Console add the property `https://nirna.vercel.app/` (URL prefix), choose **HTML
   file**, and download the file Google offers (named `google` + letters/digits + `.html`).
2. Send that file unchanged. It goes into `public/` with its exact name and content; the proxy
   already leaves such addresses alone (no language redirect) and the tests check the file is
   served byte-for-byte with status 200.
3. That is a one-file change; it is deployed like this release (§6) and then verified in Search Console.

Alternative (only if chosen instead): the meta-tag method needs no deploy — paste the token into
Admin › Site Settings › "Google site verification". Use one method, not both.

## 5. Decision: imported news (owner, 1 December 2026)

The daily news import stores short summaries of other publishers' articles with a link to the
original. Decision: keep them on the site, but `noindex, follow` and out of the sitemap; NIRNA's
own reporting (reporters, Super Admin) is what search engines are offered. Until NIRNA publishes
its own articles, the sitemap has no news article URLs; the News portal pages themselves stay
indexed. Search Console will list the imported articles under "Excluded by 'noindex' tag": expected.

## 6. Release (each step needs the owner's approval)

1. Confirm production is still `dpl_ABPjMBMv1s4LmfdpdzAZomxLpeTm` (code `0dacf5e`).
2. Deploy a clean `git archive` of this branch's commit with `vercel deploy --prod` (the Vercel
   project's GitHub link points at `SAINATHPOLICEPATIL/Nirna`, whose `main` holds old code: do not
   push there).
3. Check on `https://nirna.vercel.app`: `/robots.txt`, `/sitemap.xml` (valid, 200, `kn`/`en`
   hreflang), head tags of `/kn`, `/en`, `/en/news`, a news article, a place, `/kn/gram-sabha`,
   `/en/development/projects`; a 404 has one `noindex`; `/en/login` is `noindex`; phone widths.
4. Rollback: switch production back to `dpl_ABPjMBMv1s4LmfdpdzAZomxLpeTm`. No data involved.

## 7. Search Console handover (after the release and the verification file)

1. Open <https://search.google.com/search-console> with the owner's Google account.
2. Add property → **URL prefix** → `https://nirna.vercel.app/`.
3. Choose **HTML file** (or the meta tag, if chosen instead).
4. Open `https://nirna.vercel.app/<the file name>` in a private window: it must show the one line.
5. Click **Verify**. Keep the file in place permanently (removing it unverifies the property).
6. **Sitemaps** → submit `sitemap.xml`. Expect "Success" and the discovered URL count.
7. **URL inspection** for `/kn`, `/en`, `/kn/places/temples`, `/en/places/temples`, `/en/news`,
   `/kn/development`, `/en/map`: "URL is on Google" or "can be indexed"; the Google-selected
   canonical should equal the URL itself.
8. **Pages** report: look only at genuine errors (404 for a listed URL, server errors, "Duplicate,
   Google chose different canonical"). "Excluded by noindex" for account, search and expired pages
   is expected.
9. **Request indexing** only for the priority pages above (it has a daily quota); news articles
   are picked up from the sitemap.
10. Monthly: Pages report errors, sitemap last read date, Core Web Vitals and Mobile usability,
    Manual actions and Security issues (should be none), top queries in Performance; after each
    release, re-inspect `/kn` and `/en`.

Verification and sitemap submission are done in the owner's Google account; they are not complete
until Search Console shows them.

## 8. Production release — 1 December 2026

Approved by the owner and deployed from a clean `git archive` of `c73b8b3136faab4bbb7b5dd85ca25d2616edf7c3`
(contains the map-panel fix `0dacf5e`) with `vercel deploy --prod`. No migration, seed, content
script, environment or GitHub change.

- Deployment `dpl_27cVQBENsgz1x7Jt6FadKg2vSMKb` (`nirna-56ayg0yay-policepatilsai123-3980.vercel.app`),
  Ready, aliased to `nirna.vercel.app`. Previous (rollback): `dpl_ABPjMBMv1s4LmfdpdzAZomxLpeTm`.
- `robots.txt`: 200, `Allow: /`, `/admin`, `/api/`, `/next/` disallowed, sitemap referenced; no
  `Disallow: /`.
- `sitemap.xml`: 200, valid XML, 43 URLs (en 24, kn 19) — home 1 + 1, section and CMS pages 14 + 14,
  religious places 6 + 4, other place details 3 + 0; all on `https://nirna.vercel.app`; hreflang
  `kn`/`en`/`x-default` only, all reciprocal. No news article URLs: all 209 published news items
  in production are imported (news API 198, official RSS 11).
- Imported news (3 checked): readable (200), `noindex, follow`, not in the sitemap, attribution and
  original link shown. Two publishers (PIB, NewsBytes) refuse automated browsers ("Access Denied"),
  so those links could not be opened by script; The Hindu's opened.
- Bilingual pages (32 checked: home, about, places, temples, education, news, news locations,
  development, projects, Gram Sabha, announcements, services, map, two temples — kn and en):
  self-canonical, one `index, follow`, `kn`/`en`/`x-default` (no `kn-IN`/`en-IN`), one H1, title
  and description. English-only places: `en` + `x-default` only; Kannada address 404.
- Sign-in, registration, password and resident pages, admin: `noindex`; resident pages lead to
  sign-in. News search: `noindex, follow`. 404s: status 404, one `noindex`, no canonical.
- Structured data: valid; WebSite, Organization, Place, BreadcrumbList, PlaceOfWorship; no
  government types.
- Unchanged features: phone widths 320–390 px fit (map fix), desktop map/list side by side,
  Services links and sign-in step, `/complaints` → Services, Temples and Religious Places,
  language switch, `/` → `/kn`, News, development pages, resident and admin sign-in.

Google Search Console: **not verified** — waiting for the owner's verification file (§4, §7).

## 9. Verification file release — 1 December 2026

The owner's original file `public/google4920bf8f18218b83.html` (unchanged, byte-identical to the
download) was committed as `d2af87f53e42a3bc56850530625dbea232ba50bf` and, with the owner's approval,
deployed from a clean `git archive` with `vercel deploy --prod`: deployment
`dpl_9TqNVBAPkwLiAuGZdbiB3MEndZwp` (`nirna-fbcnz65vw-policepatilsai123-3980.vercel.app`), Ready,
aliased to `nirna.vercel.app`. Previous (rollback): `dpl_27cVQBENsgz1x7Jt6FadKg2vSMKb`.

Checked: `https://nirna.vercel.app/google4920bf8f18218b83.html` returns 200, `text/html`, no redirect,
identical bytes (also to a Google user agent); robots.txt, sitemap (43 URLs, en 24, kn 19), `/kn` and
`/en` canonicals and `index, follow`, `/` → `/kn`, phone widths unchanged.

Next (owner): click **Verify** in Search Console, then submit `sitemap.xml` (§7). Ownership counts as
verified only once Search Console says so. Keep the file in place permanently.
