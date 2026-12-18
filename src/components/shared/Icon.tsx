import type { SVGProps } from 'react'

/** A line-drawn shape (the account icons below), in the current text colour. */
const line = (d: string) => (
  <path
    d={d}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

/** Small inline SVG icon set (no icon library → no extra JS). Decorative by default. */
const paths = {
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <circle cx="17" cy="9" r="2.6" />
      <path d="M2.5 19c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z" />
      <path d="M15.2 13.4c3.4-.4 6.3 1.6 6.3 5.6h-4.6c0-2.3-.6-4.1-1.7-5.6z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="7.5" r="3.8" />
      <path d="M4.5 20.5c0-4.4 3.4-7.3 7.5-7.3s7.5 2.9 7.5 7.3z" />
    </>
  ),
  home: <path d="M12 3 2 11.5h3V21h5.5v-5.5h3V21H19v-9.5h3z" />,
  pin: (
    <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2z" />
  ),
  graduation: (
    <>
      <path d="M12 3 1 8.5l11 5.5 9-4.5V16h2V8.5z" />
      <path d="M5.5 12.6V16c0 1.9 2.9 3.5 6.5 3.5s6.5-1.6 6.5-3.5v-3.4L12 15.9z" />
    </>
  ),
  medical: (
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 11.5h-3v3h-3v-3h-3v-3h3v-3h3v3h3z" />
  ),
  megaphone: (
    <>
      <path d="M3 9.5v5h3l7 4.5v-14L6 9.5z" />
      <path
        d="M15.5 8.5a4.5 4.5 0 0 1 0 7M18 6a8 8 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M6.5 15.5 8 21h2.5l-1-5.5z" />
    </>
  ),
  chart: (
    <>
      <path d="M3 21h18v-2H3z" />
      <path d="M4 17h3v-5H4zm5 0h3V9H9zm5 0h3v-7h-3zm5 0h2V5h-2z" />
    </>
  ),
  search: (
    <path
      d="m20 20-4.6-4.6M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  ),
  menu: (
    <path
      d="M3 6h18M3 12h18M3 18h18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  ),
  close: (
    <path
      d="M5 5l14 14M19 5 5 19"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  ),
  navigation: <path d="M21 3 3 10.5l7.5 2.9L13.4 21z" />,
  trees: (
    <>
      <path d="M7 2 2.5 10H5l-3 5h4.2v4h1.6v-4H12l-3-5h2.5z" />
      <path d="M17 6l-4 7h2l-2.6 4.5h3.8V22h1.6v-4.5h3.8L19 13h2z" />
    </>
  ),
  map: <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zm0 2.2 6 2.5v11.1l-6-2.5z" />,
  arrowRight: (
    <path
      d="M4 12h15m-6-6 6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  chevronDown: (
    <path
      d="m6 9 6 6 6-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  phone: (
    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
  ),
  mail: (
    <path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2.4V17h16V7.4l-8 5.3zM5.2 7 12 11.5 18.8 7z" />
  ),
  calendar: (
    <path d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3zm12 8H5v9h14zM5 6v2h14V6z" />
  ),
  bell: line('M6 10a6 6 0 1 1 12 0c0 5.5 2.5 7 2.5 7h-17S6 15.5 6 10zm4 10a2 2 0 0 0 4 0'),
  logout: line('M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3'),
  sliders: line('M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4'),
  check: line('m5 12.5 4.5 4.5L19 7.5'),
  bolt: line('M13 2.5 4.5 13.5H12l-1 8 8.5-11H12z'),
  droplet: line('M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z'),
  copy: line('M9 9h10v11H9zM5 15V4h10'),
  clock: line('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4.5l3 2'),
  calendarPlus: line('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5'),
  repeat: line('M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4'),
  share: line('M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4'),
  link: line('M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.6 6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6'),
  info: line('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-8.5v.5'),
  idea: line(
    'M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  ),
  chat: line('M4 5h16v11H9l-5 4z'),
  alert: line('M12 3.5 2.5 20h19zM12 10v4m0 3v.5'),
  list: line('M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5'),
  eye: line('M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  eyeOff: line(
    'M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a10.4 10.4 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  ),
  grid: line('M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z'),
  globe: line(
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3z',
  ),
  account: line(
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6.5 18c1.2-2 3.2-3 5.5-3s4.3 1 5.5 3',
  ),
  award: line('M12 3a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8.6 13l-1.6 8 5-2.6 5 2.6-1.6-8'),
  /** A filled envelope: "email" for any address that isn't Gmail. */
  envelope: (
    <path d="M3 5h18a2 2 0 0 1 2 2v.4l-11 6.9L1 7.4V7a2 2 0 0 1 2-2zm-2 4.75 10.47 6.57a1 1 0 0 0 1.06 0L23 9.75V17a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" />
  ),
  download: line('M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14'),
  zoomIn: line(
    'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.2 15.2 20 20M10.5 7.8v5.4M7.8 10.5h5.4',
  ),
  cloud: line('M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.5 9.6 4.5 4.5 0 0 0 7 18.5z'),
} as const

export type IconName = keyof typeof paths

type Props = SVGProps<SVGSVGElement> & { name: IconName; title?: string }

export function Icon({ name, title, className = 'size-5', ...rest }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title && <title>{title}</title>}
      {paths[name]}
    </svg>
  )
}
