import type {
  DefaultNodeTypes,
  DefaultTypedEditorState,
  SerializedHeadingNode,
  SerializedLinkNode,
  SerializedListItemNode,
  SerializedListNode,
  SerializedParagraphNode,
  SerializedTextNode,
} from '@payloadcms/richtext-lexical'
import {
  RichText as ConvertRichText,
  type JSXConverter,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'

import { Typography } from '@/components/Typography'
import type { HeadingVariant, TypographyElement } from '@/components/Typography/types'
import { textColorClass } from '@/fields/lexical/colors'
import {
  isTypographyBlockVariant,
  type SerializedTypographyBlockNode,
} from '@/fields/lexical/typographyBlock/types'
import type { Locale } from '@/i18n/config'
import { cn } from '@/utilities/ui'

import { legacyTextStyle } from './legacyStyle'
import { resolveLink } from './links'

type NodeTypes = DefaultNodeTypes | SerializedTypographyBlockNode

/** Lexical's text format bits (`node.format` on text nodes). */
export const TEXT_FORMAT = {
  bold: 1,
  italic: 1 << 1,
  strikethrough: 1 << 2,
  underline: 1 << 3,
  code: 1 << 4,
  subscript: 1 << 5,
  superscript: 1 << 6,
  highlight: 1 << 7,
} as const

const ALIGN_CLASS: Record<string, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
  justify: 'text-justify',
  start: 'text-start',
  end: 'text-end',
}

/** Alignment class and indent style of a block (paragraph, heading, list, subheading…). */
export const blockLayout = (node: {
  format?: unknown
  indent?: unknown
}): { className?: string; style?: CSSProperties } => {
  const className = typeof node.format === 'string' ? ALIGN_CLASS[node.format] : undefined
  const indent = typeof node.indent === 'number' && node.indent > 0 ? Math.min(node.indent, 10) : 0
  // 40px a level, the same step the admin editor shows.
  return { className, style: indent ? { paddingInlineStart: `${indent * 2.5}rem` } : undefined }
}

const textConverter: JSXConverter<SerializedTextNode> = ({ node }) => {
  const format = typeof node.format === 'number' ? node.format : 0
  let content: ReactNode = node.text
  // Innermost first, so <strong><em>…</em></strong> nests the usual way.
  if (format & TEXT_FORMAT.code) content = <code className="rounded bg-surface-muted px-1 font-mono text-[0.9em]">{content}</code>
  if (format & TEXT_FORMAT.subscript) content = <sub>{content}</sub>
  if (format & TEXT_FORMAT.superscript) content = <sup>{content}</sup>
  if (format & TEXT_FORMAT.highlight) content = <mark className="bg-warning-bg text-inherit">{content}</mark>
  if (format & TEXT_FORMAT.strikethrough) content = <s>{content}</s>
  if (format & TEXT_FORMAT.underline) content = <u className="underline-offset-2">{content}</u>
  if (format & TEXT_FORMAT.italic) content = <em>{content}</em>
  if (format & TEXT_FORMAT.bold) content = <strong className="font-semibold">{content}</strong>

  const state = (node as { $?: Record<string, unknown> }).$
  const colorClass = textColorClass(state?.color)
  // Old pickers saved CSS on the node; colour tokens win over it.
  const style = legacyTextStyle(node.style)
  if (colorClass && style) delete style.color
  if (!colorClass && !style) return content
  return (
    <span className={colorClass} style={style}>
      {content}
    </span>
  )
}

const paragraphConverter: JSXConverter<SerializedParagraphNode> = ({ node, nodesToJSX }) => {
  const { className, style } = blockLayout(node)
  const children = nodesToJSX({ nodes: node.children })
  return (
    <Typography variant="p1" className={className} style={style}>
      {children.length ? children : <br />}
    </Typography>
  )
}

const HEADING: Record<string, HeadingVariant> = { h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4', h5: 'h5', h6: 'h5' }

const headingConverter: JSXConverter<SerializedHeadingNode> = ({ node, nodesToJSX }) => {
  const { className, style } = blockLayout(node)
  return (
    <Typography variant={HEADING[node.tag] ?? 'h2'} className={className} style={style}>
      {nodesToJSX({ nodes: node.children })}
    </Typography>
  )
}

const typographyBlockConverter =
  (displayAs?: TypographyElement): JSXConverter<SerializedTypographyBlockNode> =>
  function TypographyBlockConverter({ node, nodesToJSX }) {
    const variant = isTypographyBlockVariant(node.variant) ? node.variant : 's1'
    const { className, style } = blockLayout(node)
    return (
      <Typography
        variant={variant}
        as={displayAs && variant.startsWith('d') ? displayAs : undefined}
        className={className}
        style={style}
      >
        {nodesToJSX({ nodes: node.children })}
      </Typography>
    )
  }

const listConverter: JSXConverter<SerializedListNode> = ({ node, nodesToJSX }) => {
  const { className, style } = blockLayout(node)
  const numbered = node.listType === 'number'
  const Tag = numbered ? 'ol' : 'ul'
  return (
    <Tag
      start={numbered && node.start > 1 ? node.start : undefined}
      className={cn(
        'pl-5 marker:text-primary',
        numbered ? 'list-decimal' : node.listType === 'check' ? 'list-none' : 'list-disc',
        className,
      )}
      style={style}
    >
      {nodesToJSX({ nodes: node.children })}
    </Tag>
  )
}

/** A list item: no <p> inside, so nested lists stay valid HTML (<ul> inside <li>). */
const listItemConverter: JSXConverter<SerializedListItemNode> = ({ node, nodesToJSX, parent }) => {
  const nested = node.children.some((child) => child.type === 'list')
  const checklist = (parent as { listType?: string } | undefined)?.listType === 'check'
  const children = nodesToJSX({ nodes: node.children })
  return (
    // `value`: Lexical's own number, so an item that only holds a nested list doesn't take a number.
    <li
      className={cn('mt-1 font-body text-p1', nested && 'list-none')}
      value={!checklist && typeof node.value === 'number' ? node.value : undefined}
    >
      {/* Checklists aren't offered in the editor; shown as plain ticks if one ever arrives. */}
      {checklist && !nested && <span aria-hidden="true">{node.checked ? '☑ ' : '☐ '}</span>}
      {children}
    </li>
  )
}

const LINK_CLASS = 'text-primary underline underline-offset-4 transition-colors hover:text-primary-hover'

const createLinkConverter =
  (locale: Locale): JSXConverter<SerializedLinkNode> =>
  function LinkConverter({ node, nodesToJSX }) {
    const { href, internal, newTab } = resolveLink(node, locale)
    const children = nodesToJSX({ nodes: node.children })
    const tabProps = newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}
    return internal ? (
      <Link href={href} className={LINK_CLASS} {...tabProps}>
        {children}
      </Link>
    ) : (
      <a href={href} className={LINK_CLASS} {...tabProps}>
        {children}
      </a>
    )
  }

const createConverters =
  (locale: Locale, displayAs?: TypographyElement): JSXConvertersFunction<NodeTypes> =>
  ({ defaultConverters }) => ({
    ...defaultConverters,
    text: textConverter,
    paragraph: paragraphConverter,
    heading: headingConverter,
    typographyBlock: typographyBlockConverter(displayAs),
    list: listConverter,
    listitem: listItemConverter,
    link: createLinkConverter(locale),
    quote: ({ node, nodesToJSX }) => {
      const { className, style } = blockLayout(node)
      return (
        <blockquote
          className={cn('border-l-4 border-primary/40 pl-4 font-body text-p1 italic text-ink-muted', className)}
          style={style}
        >
          {nodesToJSX({ nodes: node.children })}
        </blockquote>
      )
    },
    horizontalrule: () => <hr className="border-border" />,
  })

/** Any saved rich-text value (generated types differ per field). */
type RichTextData = DefaultTypedEditorState | { root: unknown }

type Props = {
  data: RichTextData
  /** Language of the page: internal links get this prefix (`/kn/…`, `/en/…`). */
  locale: Locale
  /** Wraps the text in Tailwind's `container` (centred, max width per breakpoint). */
  enableGutter?: boolean
  /** Adds `prose` classes (needs @tailwindcss/typography). Off by default: Typography styles every node. */
  enableProse?: boolean
  /** Tag for display-style text. It defaults to h1, so set it on any heading that isn't the page title. */
  displayAs?: TypographyElement
} & React.HTMLAttributes<HTMLDivElement>

/** Renders saved rich text on the website (server component: the renderer stays out of the browser bundle). */
export function RichText(props: Props) {
  const { className, enableProse = false, enableGutter = true, displayAs, locale, data, ...rest } = props

  return (
    <ConvertRichText
      data={data as DefaultTypedEditorState}
      converters={createConverters(locale, displayAs)}
      className={cn(
        'payload-richtext',
        {
          container: enableGutter,
          'max-w-none': !enableGutter,
          'prose md:prose-md dark:prose-invert mx-auto': enableProse,
        },
        className,
      )}
      {...rest}
    />
  )
}
