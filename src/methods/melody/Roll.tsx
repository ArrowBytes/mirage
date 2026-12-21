import { LENGTHS, PITCHES, type Note } from './music'

/** Piano roll: time across, pitch up. Notes before `upTo` are lit. */
export function Roll({ notes, upTo = notes.length, active = -1 }: { notes: Note[]; upTo?: number; active?: number }) {
  const total = notes.reduce((s, n) => s + LENGTHS[n.len], 0) || 1
  const H = 16
  let x = 0
  return (
    <svg viewBox={`0 0 ${total} ${H}`} preserveAspectRatio="none" className="well h-36 w-full rounded-[16px]" aria-hidden="true">
      {Array.from({ length: H }, (_, i) => (
        <line key={i} x1={0} x2={total} y1={i + 0.5} y2={i + 0.5} stroke="rgba(255,255,255,.035)" strokeWidth={0.06} vectorEffect="non-scaling-stroke" />
      ))}
      {notes.map((n, i) => {
        const w = LENGTHS[n.len]
        const r = <rect key={i} x={x + 0.08} y={H - 1 - n.pitch + 0.15} width={w - 0.16} height={0.7} rx={0.3} fill={i === active ? 'url(#melody-irid)' : i < upTo ? '#d8dbe2' : 'rgba(255,255,255,.07)'} />
        x += w
        return r
      })}
      <defs>
        <linearGradient id="melody-irid" x1="0" x2="1">
          <stop offset="0" stopColor="#ff5ac8" />
          <stop offset=".5" stopColor="#ffb35a" />
          <stop offset="1" stopColor="#5ad8ff" />
        </linearGradient>
      </defs>
    </svg>
  )
}
export const pitchLabel = (p: number) => PITCHES[p]
