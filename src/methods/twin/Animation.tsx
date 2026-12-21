import { useMemo } from 'react'
import { play } from '../../sound'
import { Pending } from '../shared/Reveal'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

/** The real bytes of both halves, drawn as two grids of noise that pull apart. */
export default function TwinAnimation({ output, progress, skip, reducedMotion, onDone }: AnimationProps) {
  const n = useSequence(30, 3600, !!output, skip || reducedMotion, (i) => i === 0 && play('whoosh'), onDone)
  const grids = useMemo(() => output?.files.map((f) => Array.from(f.data.subarray(17, 17 + 256))) ?? [], [output])
  if (!output) return <Pending progress={progress} label="Splitting the file" />
  const gap = (n / 30) * 40
  return (
    <div className="flex items-center justify-center py-6" aria-label="Your file split into two halves" role="img">
      {grids.map((g, k) => (
        <div key={k} className="grid grid-cols-16 gap-px rounded-[12px] bg-black/40 p-2 transition-transform duration-500" style={{ transform: `translateX(${k ? gap : -gap}px) rotate(${k ? 2 : -2}deg)` }}>
          {g.map((b, i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: `rgba(228,230,236,${(b / 255) * 0.85 + 0.05})` }} />
          ))}
        </div>
      ))}
    </div>
  )
}
