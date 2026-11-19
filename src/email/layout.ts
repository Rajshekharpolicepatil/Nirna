/**
 * One plain, accessible HTML layout for every account email (invitation, verification, password
 * reset). Text comes from the CMS ("Account Texts"); everything is HTML-escaped here.
 */
const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Replace `{name}`-style placeholders. Unknown placeholders are left as they are. */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))

export function renderEmail({
  lang,
  siteName,
  heading,
  body,
  buttonLabel,
  url,
  note,
}: {
  lang: string
  siteName: string
  heading: string
  body: string
  buttonLabel: string
  url: string
  note?: string
}): string {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${escape(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
  return `<!doctype html>
<html lang="${lang === 'kn' ? 'kn' : 'en'}"><body style="margin:0;background:#f6f4ee;font-family:Arial,'Noto Sans Kannada',sans-serif;color:#1f2a1f">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="margin:0 0 16px;font-weight:bold;color:#2f5130">${escape(siteName)}</p>
<div style="background:#ffffff;border-radius:12px;padding:24px">
<h1 style="margin:0 0 16px;font-size:20px;color:#2f5130">${escape(heading)}</h1>
${paragraphs}
<p style="margin:24px 0"><a href="${escape(url)}" style="display:inline-block;background:#2f5130;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold">${escape(buttonLabel)}</a></p>
<p style="margin:0 0 8px;font-size:13px;color:#555;word-break:break-all">${escape(url)}</p>
${note ? `<p style="margin:16px 0 0;font-size:13px;color:#555">${escape(note)}</p>` : ''}
</div></div></body></html>`
}
