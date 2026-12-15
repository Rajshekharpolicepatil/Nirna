import { convertLexicalNodesToHTML, defaultHTMLConverters, type HTMLConverter } from '@payloadcms/richtext-lexical'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { RichText, TEXT_FORMAT } from '@/components/RichText'
import { legacyTextStyle } from '@/components/RichText/legacyStyle'
import { TEXT_COLORS, textColorClass } from '@/fields/lexical/colors'
import { typographyBlockHTMLConverter } from '@/fields/lexical/typographyBlock/feature.server'
import { hasRichContent, richTextValidate } from '@/fields/lexical/validate'

afterEach(() => cleanup())

// ---- fixture builders (the JSON Payload saves) ----------------------------------------------
type Node = Record<string, unknown>
const text = (value: string, format = 0, extra: Node = {}): Node => ({
  type: 'text', text: value, format, detail: 0, mode: 'normal', style: '', version: 1, ...extra,
})
const block = (type: string, children: Node[], extra: Node = {}): Node => ({
  type, children, direction: 'ltr', format: '', indent: 0, version: 1, ...extra,
})
const p = (children: Node[], extra: Node = {}) => block('paragraph', children, { textFormat: 0, ...extra })
const list = (listType: 'bullet' | 'number', items: Node[]) =>
  block('list', items, { listType, start: 1, tag: listType === 'number' ? 'ol' : 'ul' })
const li = (children: Node[], value = 1) => block('listitem', children, { value })
const link = (fields: Node, label: string) => block('link', [text(label)], { fields })
const doc = (children: Node[]) => ({ root: block('root', children) })

const FORMATS = Object.entries(TEXT_FORMAT) as [keyof typeof TEXT_FORMAT, number][]

const fixture = doc([
  // every text format bit, one per text node
  p(FORMATS.map(([name, bit]) => text(`${name} `, bit))),
  p([text('all three', TEXT_FORMAT.bold | TEXT_FORMAT.italic | TEXT_FORMAT.underline)]),
  // colour token (new), unknown token, old CSS from the previous pickers
  p([
    text('green', 0, { $: { color: 'primary' } }),
    text('unknown', 0, { $: { color: 'rainbow' } }),
    text('legacy', 0, { style: 'color: oklch(0.6 0.1 80); font-weight: 600; text-transform: uppercase; background: url(x)' }),
  ]),
  // headings with alignment and indent
  block('heading', [text('Heading one')], { tag: 'h1' }),
  block('heading', [text('Centred two')], { tag: 'h2', format: 'center' }),
  block('heading', [text('Indented three')], { tag: 'h3', indent: 2 }),
  block('heading', [text('Four')], { tag: 'h4' }),
  block('heading', [text('Five')], { tag: 'h5', format: 'right' }),
  // paragraph alignment variants
  p([text('justified')], { format: 'justify' }),
  p([text('ending')], { format: 'end' }),
  p([]),
  // typography blocks: offered (s2) and legacy (l4, d1)
  block('typographyBlock', [text('Sub large')], { variant: 's2', format: 'right' }),
  block('typographyBlock', [text('Old label')], { variant: 'l4' }),
  block('typographyBlock', [text('Old display')], { variant: 'd1' }),
  // nested lists
  list('bullet', [
    li([text('first')]),
    li([list('number', [li([text('nested one')]), li([text('nested two')], 2)])], 2),
    li([text('third'), { type: 'linebreak', version: 1 }, text('after break')], 3),
  ]),
  // links
  p([
    link({ linkType: 'internal', newTab: false, doc: { relationTo: 'news', value: { id: 1, slug: 'gram-sabha' } } }, 'news link'),
    link({ linkType: 'internal', newTab: false, doc: { relationTo: 'places', value: { id: 2, slug: 'hanuman', category: 'temple' } } }, 'temple link'),
    link({ linkType: 'internal', newTab: false, doc: { relationTo: 'news', value: 7 } }, 'unpopulated'),
    link({ linkType: 'custom', newTab: true, url: 'https://example.org' }, 'external'),
    link({ linkType: 'custom', newTab: false, url: 'javascript:alert(1)' }, 'bad'),
  ]),
  block('quote', [text('A quote')]),
  { type: 'horizontalrule', version: 1 },
])

const renderFixture = (locale: 'kn' | 'en' = 'en', displayAs?: 'h2') =>
  render(<RichText data={fixture} locale={locale} enableGutter={false} displayAs={displayAs} />).container

describe('RichText renderer', () => {
  it('renders every text format bit', () => {
    const c = renderFixture()
    const tagFor: Record<keyof typeof TEXT_FORMAT, string> = {
      bold: 'strong', italic: 'em', strikethrough: 's', underline: 'u',
      code: 'code', subscript: 'sub', superscript: 'sup', highlight: 'mark',
    }
    for (const [name] of FORMATS) {
      const el = c.querySelector(tagFor[name])
      expect(el, name).not.toBeNull()
      expect(c.textContent).toContain(name)
    }
    const combined = [...c.querySelectorAll('strong')].find((el) => el.textContent === 'all three')
    expect(combined?.querySelector('em > u')).not.toBeNull()
  })

  it('renders colour tokens as classes and keeps old CSS readable', () => {
    const c = renderFixture()
    const spans = [...c.querySelectorAll('span')]
    expect(spans.find((s) => s.textContent === 'green')?.className).toBe('text-primary')
    expect(spans.find((s) => s.textContent === 'unknown')).toBeUndefined()
    const legacy = spans.find((s) => s.textContent === 'legacy')!
    expect(legacy.style.fontWeight).toBe('600')
    expect(legacy.style.textTransform).toBe('uppercase')
    expect(legacy.getAttribute('style')).not.toContain('url(')
  })

  it('renders headings with alignment and indent', () => {
    const c = renderFixture()
    expect(c.querySelector('h1')?.textContent).toBe('Heading one')
    expect(c.querySelector('h2')?.className).toContain('text-center')
    expect((c.querySelector('h3') as HTMLElement).style.paddingInlineStart).toBe('5rem')
    expect(c.querySelector('h4')?.textContent).toBe('Four')
    expect(c.querySelector('h5')?.className).toContain('text-right')
    const ps = [...c.querySelectorAll('p')]
    expect(ps.find((el) => el.textContent === 'justified')?.className).toContain('text-justify')
    expect(ps.find((el) => el.textContent === 'ending')?.className).toContain('text-end')
    expect(ps.some((el) => el.innerHTML === '<br>')).toBe(true)
  })

  it('renders typography blocks with their text (offered and older variants)', () => {
    const c = renderFixture()
    const s2 = c.querySelector('[data-variant="s2"]')!
    expect(s2.textContent).toBe('Sub large')
    expect(s2.className).toContain('text-right')
    expect(c.querySelector('[data-variant="l4"]')?.textContent).toBe('Old label')
    expect(c.querySelector('[data-variant="d1"]')?.tagName).toBe('H1')
    // displayAs: a display style that isn't the page title renders as the given tag
    cleanup()
    expect(renderFixture('en', 'h2').querySelector('[data-variant="d1"]')?.tagName).toBe('H2')
  })

  it('renders nested lists as valid HTML (no <p> around list items)', () => {
    const c = renderFixture()
    const ul = c.querySelector('ul')!
    expect(ul.children).toHaveLength(3)
    expect(ul.querySelector(':scope > li > ol')).not.toBeNull()
    expect(ul.querySelectorAll('ol > li')).toHaveLength(2)
    expect(c.querySelector('li p, p ul, p ol')).toBeNull()
    expect(ul.querySelector('br')).not.toBeNull()
    // the item that only holds the nested list keeps Lexical's numbering
    expect(ul.querySelector('ol > li:nth-child(2)')?.getAttribute('value')).toBe('2')
  })

  it('resolves links per language and blocks unsafe addresses', () => {
    const kn = renderFixture('kn')
    const byText = (c: HTMLElement, label: string) =>
      [...c.querySelectorAll('a')].find((a) => a.textContent === label)!
    expect(byText(kn, 'news link').getAttribute('href')).toBe('/kn/news/gram-sabha')
    expect(byText(kn, 'temple link').getAttribute('href')).toBe('/kn/places/temples/hanuman')
    expect(byText(kn, 'unpopulated').getAttribute('href')).toBe('#')
    const ext = byText(kn, 'external')
    expect(ext.getAttribute('href')).toBe('https://example.org')
    expect(ext.getAttribute('target')).toBe('_blank')
    expect(ext.getAttribute('rel')).toBe('noopener noreferrer')
    expect(byText(kn, 'bad').getAttribute('href')).toBe('#')
    cleanup()
    expect(byText(renderFixture('en'), 'news link').getAttribute('href')).toBe('/en/news/gram-sabha')
  })

  it('renders quotes and dividers', () => {
    const c = renderFixture()
    expect(c.querySelector('blockquote')?.textContent).toBe('A quote')
    expect(c.querySelector('hr')).not.toBeNull()
  })

  it('renders older content saved by the previous editors unchanged in meaning', () => {
    const old = doc([
      p([text('Bold', 1), text(' and '), text('underlined', 8)]),
      list('bullet', [li([text('item')])]),
    ])
    const c = render(<RichText data={old} locale="kn" enableGutter={false} />).container
    expect(c.querySelector('strong')?.textContent).toBe('Bold')
    expect(c.querySelector('u')?.textContent).toBe('underlined')
    expect(c.querySelector('ul > li')?.textContent).toBe('item')
  })
})

describe('Typography block HTML export', () => {
  it('keeps the text inside the block', async () => {
    const node = block('typographyBlock', [text('Inside', 1)], { variant: 's1', format: 'center' })
    const html = await convertLexicalNodesToHTML({
      converters: [...defaultHTMLConverters, typographyBlockHTMLConverter as HTMLConverter],
      lexicalNodes: [node as never],
      parent: { type: 'root', version: 1 } as never,
      req: null,
      currentDepth: 0,
      depth: 0,
      draft: false,
      overrideAccess: true,
      showHiddenFields: false,
    })
    expect(html).toContain('data-variant="s1"')
    expect(html).toContain('text-align: center;')
    expect(html).toContain('Inside')
  })
})

describe('Colour list', () => {
  it('has unique tokens and classes, and maps tokens exactly', () => {
    const classes = Object.values(TEXT_COLORS).map((c) => c.className)
    expect(new Set(classes).size).toBe(classes.length)
    expect(textColorClass('primary')).toBe('text-primary')
    expect(textColorClass('toString')).toBeUndefined()
    expect(textColorClass(undefined)).toBeUndefined()
  })

  it('reads only colour, weight and case from old CSS', () => {
    expect(legacyTextStyle('color: red; position: fixed')).toEqual({ color: 'red' })
    expect(legacyTextStyle('')).toBeUndefined()
  })
})

describe('Rich text validation', () => {
  const required = richTextValidate({ required: true })
  const short = richTextValidate({ maxChars: 5 })
  const call = (v: ReturnType<typeof richTextValidate>, value: unknown) =>
    v(value as never, {} as never)

  it('rejects an editor holding only an empty paragraph when required', () => {
    expect(hasRichContent(doc([p([])]))).toBe(false)
    expect(call(required, doc([p([])]))).toBe('This field is required.')
    expect(call(required, doc([p([text('   ')])]))).toBe('This field is required.')
    expect(call(required, null)).toBe('This field is required.')
    expect(call(required, doc([p([text('Hello')])]))).toBe(true)
    expect(call(richTextValidate({}), doc([p([])]))).toBe(true)
  })

  it('limits plain-text length when asked', () => {
    expect(call(short, doc([p([text('abc', 1)])]))).toBe(true)
    expect(call(short, doc([p([text('abcdefgh')])]))).toMatch(/under 5 characters/)
  })
})
