import { useMemo } from 'react'
import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { moveName, type Move } from './codec'
import { apply, solved, visible, type Sticker } from './model'

// Muted sticker colours: U white, D yellow, L orange, R red, F green, B blue.
export const COLORS = ['#e9e7e2', '#e2c25a', '#d9824a', '#b94a44', '#4f9f74', '#4a6fb3']

/** Isometric view of the cube; each sticker is a quad in screen space. */
export function CubeView({ st, size = 200 }: { st: Sticker[]; size?: number }) {
  const s = size / 6.4
  const proj = (q: number[]) => `${size / 2 + (q[0] - q[2]) * s * 0.866},${size / 2 + (-q[1] + (q[0] + q[2]) * 0.5) * s}`
  const quads = visible(st).map((k, i) => {
    const f = [0, 1, 2].find((a) => k.n[a] !== 0)!
    const [u, v] = [0, 1, 2].filter((a) => a !== f)
    const c = k.p.map((x, a) => x + k.n[a] * 0.5)
    const corner = (du: number, dv: number) => {
      const q = [...c]
      q[u] += du * 0.44
      q[v] += dv * 0.44
      return proj(q)
    }
    const pts = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].join(' ')
    return <polygon key={i} points={pts} fill={COLORS[k.color]} stroke="#0d0d10" strokeWidth={size / 120} strokeLinejoin="round" />
  })
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
      <polygon points={[[1.5, 1.5, -1.5], [1.5, -1.5, -1.5], [1.5, -1.5, 1.5], [-1.5, -1.5, 1.5], [-1.5, 1.5, 1.5], [-1.5, 1.5, -1.5]].map((q) => proj(q.map((x) => x * 1.02))).join(' ')} fill="#0d0d10" />
      {quads}
    </svg>
  )
}

/** The cube is scrambled move by move, with the notation lighting up as it goes. */
export default function CubeAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const moves: Move[] = (output?.display as { moves?: Move[] })?.moves ?? []
  const states = useMemo(() => {
    const out = [solved()]
    for (const m of moves) out.push(apply(out[out.length - 1], m))
    return out
  }, [moves])
  const n = useSequence(moves.length, 6000, !!output, skip || reducedMotion, (i) => i % 2 === 0 && play('wood', 0.3 + (moves[i]?.face ?? 0) / 10), onDone)
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start" role="img" aria-label={n >= moves.length ? `Your key: ${moves.map(moveName).join(' ')}` : 'Scrambling the cube'}>
      <div key={Math.min(n, moves.length)} className="shrink-0 animate-[land_200ms_var(--ease-spring)]">
        <CubeView st={states[Math.min(n, states.length - 1)]} size={190} />
      </div>
      <p className="mono flex flex-wrap gap-x-2 gap-y-1 text-[13px] leading-relaxed" aria-hidden="true">
        {moves.map((m, i) => (
          <span key={i} className={i < n ? (i === n - 1 ? 'text-irid-3' : 'text-text') : 'text-text-3/40'}>
            {moveName(m)}
          </span>
        ))}
      </p>
    </div>
  )
}
