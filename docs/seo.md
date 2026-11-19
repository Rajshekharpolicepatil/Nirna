# NIRNA SEO — how it works

Two halves: what editors fill in (the admin, with the official **Payload SEO plugin**,
`@payloadcms/plugin-seo` 3.93.0) and what the website sends to Google and social apps (Next.js
metadata, structured data, sitemap). Both use the same fallbacks, so the admin preview shows what
Google gets.

## For editors: the SEO section

On every **Page, Place, Facility, News article and Event** (News: its own **SEO** tab; the others:
at the bottom of the form). All fields are optional and **per language** except the share image.

| Part | What it does |
|---|---|
| Checklist | "x/3 checks are passing": title length, description length, share image |
| Title in Google | Length guide while typing (best 50–60 characters; at most 70). **Auto-generate**: the page's own title/name + " \| site name" when it fits |
| Description in Google | Length guide (best 100–150; at most 170). **Auto-generate**: the summary, or the start of the description / page introduction, cut at a word |
| Share image (WhatsApp, Facebook) | **Auto-generate**: the featured image or first photo (Pages: first block photo). One picture for both languages |
| Preview | How the Google result looks, with the page's real address in the language being edited |
| Hide from search engines | `noindex` and left out of the sitemap |
| Canonical URL | Only when the content is a copy of another page |

Empty fields are fine: the website then uses the page's own title, summary and first photo
(the homepage: Site Settings). Auto-generate only fills the field — adjust it, then save.

**Site-wide settings** (Site Settings): site name and description (per language), logo, default
share image, Google / Bing verification codes, and "Hide the whole site from search engines".

## What the website sends

- **Title, description, canonical address** and **language links** (hreflang `kn-IN`, `en-IN`,
  `x-default`) — only for the languages a record exists in.
- **Robots**: drafts, previews, hidden pages and non-production deployments are `noindex`;
  everything else allows large image previews.
- **Open Graph and X/Twitter cards** for link previews (article dates on news).
- **Structured data** (schema.org JSON-LD), checked with Google's Rich Results Test:
  - every page: `WebSite`, `Organization` (with the logo once uploaded), the village as a `Place`;
  - breadcrumbs (`BreadcrumbList`) on inner pages;
  - **news**: `NewsArticle` (headline, summary, dates, photo, reporter or the site as author) —
    only for NIRNA's own reporting, never for items collected from other publishers;
  - **places and facilities**: typed by category (`PlaceOfWorship`, `LandmarksOrHistoricalBuildings`,
    `School`, `CollegeOrUniversity`, `Hospital`, `MedicalClinic`, `BankOrCreditUnion`, `BusStop`,
    `GovernmentOffice`, `CivicStructure`, `Place`). Address, phone and email only when the record is
    **verified**; map position only when the **coordinates are verified** (never guessed).
- **`/sitemap.xml`**: every published, indexable page in both languages, with language links,
  last-changed date and up to five **photos** per page (Google Images).
- **`/robots.txt`**: open to search engines and AI search crawlers; admin and API closed.

## Where it lives

| File | Purpose |
|---|---|
| `src/fields/index.ts` (`seoFields`) | The SEO section, built from the plugin's own fields (kept under the existing name `seo`, so no database change) |
| `src/seo/generate.ts` | The four Auto-generate functions (registered with `seoPlugin` in `payload.config.ts`) |
| `src/seo/documents.ts` | Fallbacks shared by the website and Auto-generate |
| `src/seo/metadata.ts` | Page metadata (title, description, canonical, hreflang, robots, Open Graph) |
| `src/seo/jsonLd.ts` | Structured data |
| `src/app/sitemap.ts`, `src/app/robots.ts` | Sitemap and robots |

The plugin's Auto-generate endpoints (`/api/plugin-seo/generate-*`) answer only a signed-in
admin account that may see (or create) the record; visitors and residents are refused.

## Tests

`tests/unit/seo.test.ts` (fallbacks, Auto-generate, structured data), `tests/int/seo.int.spec.ts`
(who may call Auto-generate), `tests/e2e/news-admin.e2e.spec.ts` (the SEO tab end to end: generate,
preview, save, the title and `NewsArticle` on the public page).

## After release

1. Google Search Console: add the site, paste the verification code into Site Settings, submit
   `https://<domain>/sitemap.xml`.
2. Upload the official logo and a default share image in Site Settings.
3. Spot-check a news article and a temple page with https://search.google.com/test/rich-results.
