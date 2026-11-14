import { NotFoundMessage } from '@/components/layout/NotFoundMessage'
import { getDictionary } from '@/i18n/getDictionary'

/**
 * Friendly "not found / coming soon" page (still a real 404 for search engines).
 * Text is built in (src/i18n/dictionaries), so it needs no database change; it can move into
 * the CMS when the schema is finalised. The language is picked from the URL in NotFoundMessage,
 * which keeps all [locale] pages statically rendered.
 */
export default function NotFound() {
  return (
    <section className="relative overflow-hidden bg-cream py-16 sm:py-24">
      <Decoration />
      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
        <Emblem />
        <NotFoundMessage
          texts={{ kn: getDictionary('kn').notFound, en: getDictionary('en').notFound }}
        />
      </div>
    </section>
  )
}

/** A small temple tower rising from green hills — decorative "work in progress" emblem. */
function Emblem() {
  return (
    <svg aria-hidden viewBox="0 0 160 120" className="mx-auto h-28 w-auto sm:h-32">
      <circle cx="122" cy="30" r="14" className="fill-accent/60" />
      <path d="M0 104 C40 84 70 96 100 88 S140 82 160 92 V120 H0z" className="fill-leaf/40" />
      <path d="M0 112 C45 98 90 110 160 104 V120 H0z" className="fill-leaf/70" />
      <path d="M80 18 83 28h-6z" className="fill-accent" />
      <path d="M74 28h12l3 11H71z" className="fill-accent" />
      <path d="M69 39h22l4 13H65z" className="fill-accent-hover" />
      <path d="M62 52h36v40H62z" className="fill-primary" />
      <path d="M75 70h10v22H75z" className="fill-cream" />
      {/* scaffolding: the page is still being built */}
      <path
        d="M54 92V46m52 46V46M54 58h52M54 74h52"
        className="stroke-ink/40"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

/** Faint leaves in the corners, matching the rest of the site. */
function Decoration() {
  const leaf = (x: number, y: number, r: number) => (
    <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="30" ry="12" transform={`rotate(${r} ${x} ${y})`} />
  )
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 400"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 size-full fill-leaf/15"
    >
      {[
        leaf(60, 80, -30),
        leaf(95, 140, 25),
        leaf(70, 200, -20),
        leaf(1130, 260, 30),
        leaf(1100, 320, -25),
        leaf(1150, 200, 15),
      ]}
    </svg>
  )
}
