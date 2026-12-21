/** Bespoke method icons: 24 grid, 1.5 stroke, round joins. Drawn for Mirage, not stock. */
import type { SVGProps } from 'react'

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

type P = SVGProps<SVGSVGElement>
export const icons: Record<string, (p: P) => React.ReactElement> = {
  words: (p) => (
    <svg {...base} {...p}><path d="M4 7h7M4 12h11M4 17h5" /><path d="M14 17h6" strokeDasharray="1.5 2.5" /><path d="M17 5.5v3" /></svg>
  ),
  emoji: (p) => (
    <svg {...base} {...p}><rect x="3" y="5" width="5" height="14" rx="2.5" /><rect x="9.5" y="5" width="5" height="14" rx="2.5" /><rect x="16" y="5" width="5" height="14" rx="2.5" /><circle cx="5.5" cy="12" r=".6" fill="currentColor" /><circle cx="12" cy="10" r=".6" fill="currentColor" /><circle cx="18.5" cy="14" r=".6" fill="currentColor" /></svg>
  ),
  qr: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="3.5" width="6" height="6" rx="1.2" /><rect x="14.5" y="3.5" width="6" height="6" rx="1.2" /><rect x="3.5" y="14.5" width="6" height="6" rx="1.2" /><path d="M14.5 14.5h2v2M20.5 14.5v2M14.5 20.5h6M18.5 18.5h2" /></svg>
  ),
  chess: (p) => (
    <svg {...base} {...p}><path d="M8 20h8M9 20l.8-5h4.4l.8 5" /><path d="M9.8 15c-1.6-1.4-2.3-3-1.8-4.9C8.6 7.6 10.5 6 12.7 5.6l.3-1.6 1.4 1.8c1.2.9 1.9 2.4 1.6 4.2l-2.6-.6-1.8 2" /></svg>
  ),
  cards: (p) => (
    <svg {...base} {...p}><rect x="7.5" y="4" width="10" height="14" rx="1.8" transform="rotate(12 12.5 11)" /><rect x="5" y="5" width="10" height="14" rx="1.8" transform="rotate(-8 10 12)" /><path d="M9.5 10.5l1.2 1.6-1.2 1.6-1.2-1.6z" /></svg>
  ),
  cube: (p) => (
    <svg {...base} {...p}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5L12 12l8-4.5M12 12v9" /><path d="M8 5.2l8 4.6M16 5.2L8 9.8" opacity=".5" /></svg>
  ),
  melody: (p) => (
    <svg {...base} {...p}><path d="M3 8h18M3 12h18M3 16h18" opacity=".35" /><circle cx="7" cy="16" r="1.6" /><circle cx="13" cy="12" r="1.6" /><circle cx="18" cy="8" r="1.6" /><path d="M8.6 16V6.5M14.6 12V5" /></svg>
  ),
  iching: (p) => (
    <svg {...base} {...p}><path d="M5 5h14M5 9h5.5M13.5 9H19M5 13h14M5 17h5.5M13.5 17H19M5 21h14" /></svg>
  ),
  dna: (p) => (
    <svg {...base} {...p}><path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12" /><path d="M8.5 6.5h7M9 11h6M9 15.5h6" opacity=".55" /></svg>
  ),
  photo: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 16l5-5 4 4 2.5-2.5 5.5 5" /><path d="M14 4.5v15" strokeDasharray="1 2" opacity=".6" /></svg>
  ),
  noise: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" /><path d="M7 8h1M11 7h1M15 9h1M8 12h1M13 12h1M16 14h1M7 16h1M11 16h1" strokeWidth="2" /></svg>
  ),
  song: (p) => (
    <svg {...base} {...p}><path d="M3 12h2l1.5-5 3 11 3-14 3 12 2-6 1.5 2H21" /></svg>
  ),
  games: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="3.5" width="12" height="12" rx="1.5" /><rect x="8.5" y="8.5" width="12" height="12" rx="1.5" /><path d="M8.5 3.5v5M3.5 8.5h5M14.5 8.5v12M8.5 14.5h12" opacity=".45" /></svg>
  ),
  invisible: (p) => (
    <svg {...base} {...p}><path d="M4 9h16M4 14h10" /><path d="M16.5 14h.01M18.5 14h.01M20.5 14h.01" strokeWidth="2" opacity=".6" /><path d="M4 19h6" opacity=".35" /></svg>
  ),
  glyph: (p) => (
    <svg {...base} {...p}><path d="M5 6h6M8 6v6M5 12h6M14 5l2 3 2-3M16 8v4M13 15h7M15 15v5M18 15v5M5 16l3 4 3-4" /></svg>
  ),
  twin: (p) => (
    <svg {...base} {...p}><rect x="3" y="5" width="10" height="14" rx="2" /><rect x="11" y="5" width="10" height="14" rx="2" strokeDasharray="2 2" /></svg>
  ),
  sheet: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="4" width="17" height="16" rx="2" /><path d="M3.5 9h17M3.5 14h17M9 4v16M15 4v16" opacity=".6" /></svg>
  ),
  fasta: (p) => (
    <svg {...base} {...p}><path d="M4 6h3M9 6h3M14 6h6M4 11h6M12 11h3M17 11h3M4 16h2M8 16h7M17 16h3" /></svg>
  ),
  spectro: (p) => (
    <svg {...base} {...p}><path d="M4 18V14M7 18V9M10 18V12M13 18V6M16 18V11M19 18V15" /><path d="M3 20.5h18" opacity=".4" /></svg>
  ),
  link: (p) => (
    <svg {...base} {...p}><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></svg>
  ),
  password: (p) => (
    <svg {...base} {...p}><rect x="3.5" y="9" width="17" height="9" rx="2.5" /><path d="M7.5 13.5h.01M10.5 13.5h.01M13.5 13.5h.01" strokeWidth="2.2" /><path d="M16.5 13.5h1.5" /></svg>
  ),
  vault: (p) => (
    <svg {...base} {...p}><path d="M6 3.5h8l4 4v13H6z" /><path d="M14 3.5v4h4" /><circle cx="12" cy="14" r="2.6" /><path d="M12 11.4v-1M12 17.6v-1" /></svg>
  ),
}

export function MethodIcon({ id, ...p }: { id: string } & P) {
  const I = icons[id] ?? icons.vault
  return <I aria-hidden="true" {...p} />
}
