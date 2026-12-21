import { useMemo } from 'react'
import { play } from '../../sound'
import { Pending } from '../shared/Reveal'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

const BARS = 96

/** The real waveform of the generated track, drawn bar by bar. */
export default function SongAnimation({ output, progress, skip, reducedMotion, onDone }: AnimationProps) {
  const peaks = useMemo(() => {
    const f = output?.files[0]
    if (!f) return []
    const v = new DataView(f.data.buffer, f.data.byteOffset + 44, f.data.byteLength - 44)
    const n = Math.floor(v.byteLength / 2)
    const per = Math.max(1, Math.floor(n / BARS))
    return Array.from({ length: BARS }, (_, b) => {
      let m = 0
      for (let i = b * per; i < Math.min(n, (b + 1) * per); i += 7) m = Math.max(m, Math.abs(v.getInt16(i * 2, true)))
      return m / 32768
    })
  }, [output])
  const max = Math.max(0.01, ...peaks)
  const n = useSequence(peaks.length, 4000, peaks.length > 0, skip || reducedMotion, (i) => i % 12 === 0 && play('note', ['A3', 'C4', 'E4', 'G4'][(i / 12) % 4 | 0]), onDone)
  if (!output) return <Pending progress={progress} label="Writing the song" />
  const secs = (output.display as { seconds?: number })?.seconds ?? 0
  return (
    <div className="space-y-3">
      <div className="well flex h-40 items-center gap-[2px] rounded-[18px] px-4" aria-hidden="true">
        {peaks.map((p, i) => (
          <span key={i} className="flex-1 rounded-full transition-[height] duration-300" style={{ height: `${i < n ? 8 + (p / max) * 80 : 4}%`, background: i < n ? '#d8dbe2' : 'rgba(255,255,255,.08)' }} />
        ))}
      </div>
      <p className="mono text-[12px] text-text-2">{Math.floor(secs / 60)}:{String(Math.round(secs % 60)).padStart(2, '0')} of music</p>
    </div>
  )
}
