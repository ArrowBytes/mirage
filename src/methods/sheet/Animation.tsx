import { play } from '../../sound'
import { LinesReveal, useTextOf } from '../shared/Reveal'
import type { AnimationProps } from '../types'

export default function SheetAnimation(p: AnimationProps) {
  const lines = useTextOf(p, 22)
  const rows = (p.output?.display as { rows?: number })?.rows
  return (
    <div className="space-y-3">
      <LinesReveal
        p={p}
        lines={lines}
        label="Filling in the spreadsheet"
        sound={(i) => i % 2 === 0 && play('tick', (i % 10) / 10)}
        render={(l, i) => (
          <span className={`grid grid-cols-[88px_1fr_70px] gap-3 sm:grid-cols-[96px_1.4fr_1fr_70px_1fr] ${i === 0 ? 'text-text-3' : 'text-text-2'}`}>
            {l.split(',').map((c, k) => (
              <span key={k} className={`truncate ${k === 2 || k === 4 ? 'hidden sm:block' : ''} ${k === 3 ? 'text-right text-text' : ''}`}>
                {c}
              </span>
            ))}
          </span>
        )}
      />
      {rows && <p className="mono text-[12px] text-text-2">{rows.toLocaleString()} rows</p>}
    </div>
  )
}
