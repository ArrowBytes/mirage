import { play } from '../../sound'
import { LinesReveal, useTextOf } from '../shared/Reveal'
import type { AnimationProps } from '../types'

const TINT: Record<string, string> = { A: '#9fd8b8', T: '#e8b46a', C: '#5ad8ff', G: '#ff8ab0' }

export default function FastaAnimation(p: AnimationProps) {
  const lines = useTextOf(p, 18)
  return (
    <LinesReveal
      p={p}
      lines={lines}
      label="Writing the sequence"
      sound={(i) => i % 3 === 0 && play('tick', (i % 9) / 9)}
      render={(l) =>
        l.startsWith('>') ? (
          <span className="text-text-3">{l}</span>
        ) : (
          <span className="tracking-[0.12em]">
            {[...l].map((c, k) => (
              <span key={k} style={{ color: TINT[c] }}>
                {c}
              </span>
            ))}
          </span>
        )
      }
    />
  )
}
