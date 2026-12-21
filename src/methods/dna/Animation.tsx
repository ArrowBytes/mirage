import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { pairOf } from './codec'

const TINT: Record<string, string> = { A: '#9fd8b8', T: '#e8b46a', C: '#5ad8ff', G: '#ff8ab0' }
const ROW = 36

/** A double helix is zipped up base pair by base pair; the letters fill in below. */
export default function DnaAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const bases: string = (output?.display as { bases?: string })?.bases ?? ''
  const n = useSequence(bases.length, 5600, !!output, skip || reducedMotion, (i) => i % 3 === 0 && play('tick', 'ACGT'.indexOf(bases[i]) / 4 + 0.2), onDone)
  const rows = bases.match(new RegExp(`.{1,${ROW}}`, 'g')) ?? []
  return (
    <div className="space-y-4" role="img" aria-label={n >= bases.length ? `Your key: ${bases}` : 'Building the DNA strand'}>
      <div className="space-y-1" aria-hidden="true">
        {rows.map((row, r) => (
          <svg key={r} viewBox={`0 0 ${ROW * 10} 44`} className="w-full">
            {[...row].map((b, k) => {
              const i = r * ROW + k
              const ph = (i / 10) * Math.PI * 2
              const y1 = 22 + Math.sin(ph) * 16
              const y2 = 22 - Math.sin(ph) * 16
              const x = k * 10 + 5
              const on = i < n
              const front = Math.cos(ph) > 0
              return (
                <g key={k} opacity={on ? 1 : 0.08}>
                  <line x1={x} x2={x} y1={y1} y2={(y1 + y2) / 2} stroke={TINT[b]} strokeWidth={2.2} />
                  <line x1={x} x2={x} y1={(y1 + y2) / 2} y2={y2} stroke={TINT[pairOf(b)]} strokeWidth={2.2} />
                  <circle cx={x} cy={y1} r={front ? 2.6 : 1.8} fill={front ? '#e4e6ec' : '#6b6b76'} />
                  <circle cx={x} cy={y2} r={front ? 1.8 : 2.6} fill={front ? '#6b6b76' : '#e4e6ec'} />
                </g>
              )
            })}
          </svg>
        ))}
      </div>
      <p className="mono break-all text-[13px] leading-relaxed tracking-[0.12em]" aria-hidden="true">
        {[...bases].map((b, i) => (
          <span key={i} style={{ color: i < n ? TINT[b] : 'rgba(255,255,255,.08)' }}>
            {b}
            {i % 12 === 11 ? ' ' : ''}
          </span>
        ))}
      </p>
    </div>
  )
}
