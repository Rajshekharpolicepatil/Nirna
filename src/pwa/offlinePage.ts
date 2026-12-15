import { APP_BACKGROUND, APP_THEME } from './manifest'

export type OfflineTexts = { lang: string; heading: string; text: string; retry: string }

const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** The emblem, inline so the page needs no other file while offline. */
const EMBLEM = `<svg aria-hidden="true" viewBox="0 0 56 48" width="84" height="72"><path d="M28 4 31 14h-6z" fill="#e0a526"/><path d="M22 14h12l3 10H19z" fill="#e0a526"/><path d="M17 24h22l3 10H14z" fill="#c98f17"/><path d="M2 40c10-8 24-10 38-6 6 2 10 2 14 0-6 8-20 12-34 10C12 43 6 42 2 40z" fill="${APP_THEME}"/><path d="M6 44c12-5 26-5 40-1-12 5-28 5-40 1z" fill="#8fb07a"/></svg>`

/**
 * The page the service worker shows when a page can't load offline: self-contained (inline style,
 * emblem and script), in both languages, Kannada first. Reloads by itself when the connection is
 * back. Languages without words in Site Settings are left out.
 */
export function offlinePageHtml(siteName: string, texts: OfflineTexts[]): string {
  const blocks = texts
    .filter((t) => t.heading)
    .map(
      (t) => `<section lang="${escape(t.lang)}">
  <h1>${escape(t.heading)}</h1>
  ${t.text ? `<p>${escape(t.text)}</p>` : ''}
  ${t.retry ? `<button type="button" onclick="location.reload()">${escape(t.retry)}</button>` : ''}
</section>`,
    )
    .join('\n<hr>\n')
  return `<!doctype html>
<html lang="${escape(texts[0]?.lang ?? 'kn')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${APP_THEME}">
<meta name="robots" content="noindex">
<title>${escape(siteName)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
    padding:calc(env(safe-area-inset-top) + 24px) 24px calc(env(safe-area-inset-bottom) + 24px);
    background:${APP_BACKGROUND};color:#1d2a20;
    font-family:"Noto Sans Kannada",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.6}
  main{max-width:28rem;text-align:center}
  h1{margin:16px 0 8px;font-size:1.35rem;color:${APP_THEME}}
  p{margin:0 0 16px;color:#4b5a50}
  button{font:inherit;font-weight:600;min-height:44px;padding:10px 24px;border:0;border-radius:999px;
    background:${APP_THEME};color:#fff;cursor:pointer}
  button:hover{background:#173e25}
  button:focus-visible{outline:3px solid #e0a526;outline-offset:2px}
  hr{border:0;border-top:1px solid #e3e1da;margin:24px auto;width:4rem}
  .name{margin-top:28px;font-size:.875rem;color:#4b5a50}
</style>
</head>
<body>
<main>
${EMBLEM}
${blocks}
<p class="name">${escape(siteName)}</p>
</main>
<script>addEventListener('online',function(){location.reload()})</script>
</body>
</html>`
}
