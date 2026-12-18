# Installable app (PWA)

Visitors can add the website to their phone's or computer's home screen. It then opens full screen like an app, in the language they installed it from.

## Where things are

| Piece | Where |
| --- | --- |
| Words, on/off, from which page, snooze days | Admin › Site Settings › **Install as app** (both languages) |
| Manifest, one per language (`/kn/manifest.webmanifest`, `/en/…`; `/manifest.webmanifest` = Kannada) | `src/pwa/manifest.ts`, routes in `src/app/…/manifest.webmanifest/` |
| Home-screen shortcuts | The first 4 links of the header menu (Admin › Header) |
| Icons | `public/icons/`, `public/apple-touch-icon.png`, made by `node scripts/generate-pwa-icons.mjs` from `public/brand/app-icon.svg` (the temporary emblem; replace it with the official logo and run the script again) |
| Install-dialog screenshots | `public/screenshots/`, made by `node scripts/capture-pwa-screenshots.mjs https://nirna.vercel.app` |
| Service worker | `public/sw.js`, registered by `src/pwa/ServiceWorker.tsx` (production only) |
| Offline page (`/offline.html`) | `src/pwa/offlinePage.ts`; words from Site Settings |
| "Get the app" popup | `src/pwa/InstallPrompt.tsx`; rules in `src/pwa/rules.ts` |

## What the service worker does

| Request | Handling |
| --- | --- |
| Pages | **Always from the network**, so news, notices and alerts are never old. With no connection the offline page shows, and the page reloads itself when the connection is back. |
| Important phone numbers (`/kn/contacts`, `/en/contacts`) | One of two exceptions: from the network when there is a connection, and a copy is saved each time; with no connection the saved copy shows, so the numbers and call buttons work offline. |
| Village Calendar (`/kn/calendar`, `/en/calendar`) | Same as the phone numbers: saved each time it opens, shown offline. "Today" is worked out on the phone, so an old saved copy still marks the right day. |
| Build files (`/_next/static/…`) | Kept after first use (up to 250). |
| Images and app icons | Shown from the cache, refreshed in the background (up to 120). |
| Admin, API, preview, sign-in/register/password pages, resident pages, page data, non-GET, other sites | Not touched. |

- **New version:** a small message "A new version… / Update" appears at the top. Tapping Update switches and reloads once; × hides the message (the new version then starts on the next visit). Nothing reloads by itself.
- **Changing the rules:** bump `VERSION` in `public/sw.js`. Changed offline-page words also reach visitors with the next `VERSION`.
- **`/sw.js`** is sent with `no-cache`, so browsers check it on every visit.

## Off switches

- **Popup only:** untick "Show the Get the app popup" in Site Settings (no deploy), or set `NEXT_PUBLIC_DISABLE_INSTALL_PROMPT=true` and redeploy.
- **Service worker:** set `NEXT_PUBLIC_DISABLE_SW=true` and redeploy. Each visitor's browser removes it on their next visit.

## When the popup shows

- From the page of a visit set in Site Settings (default: the 2nd page), about a second after the page appears.
- **Chrome, Edge, Samsung Internet:** an Install button that opens the browser's install dialog.
- **iPhone and iPad Safari:** the steps "Tap Share, then Add to Home Screen".
- **Never:** inside the installed app; in apps' built-in browsers (Instagram, Facebook, LinkedIn…); for the set number of days after "Not now", ×, Escape or declining the browser dialog; in admin preview; when a word is missing in Site Settings.
- Phones: bottom of the screen; tablets and computers: bottom-right. A sticky bottom bar can set `--sticky-bar-height` on `<body>` to lift it.
- It doesn't take focus when it appears, and slides in only for visitors who haven't asked for reduced motion.

## Checking it

- `pnpm test:unit` (`tests/unit/pwa.test.ts`) and `tests/e2e/pwa.e2e.spec.ts`.
- **Chrome DevTools › Application:** Manifest shows no installability errors; Service workers shows `sw.js` activated (production build only); Network › Offline, then reload: the offline page.
