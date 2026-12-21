import { play } from '../../sound'
import { Roll } from '../melody/Roll'
import { PITCHES, type Note } from '../melody/music'
import { Pending } from '../shared/Reveal'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

export default function TuneAnimation({ output, progress, skip, reducedMotion, onDone }: AnimationProps) {
  const d = output?.display as { notes?: Note[]; count?: number } | undefined
  const notes = d?.notes ?? []
  const n = useSequence(notes.length, 5000, !!output, skip || reducedMotion, (i) => i % 2 === 0 && play('note', PITCHES[notes[i].pitch]), onDone)
  if (!output) return <Pending progress={progress} label="Composing" />
  const mins = ((d?.count ?? 0) * 2.5 * 0.2) / 60
  return (
    <div className="space-y-3">
      <Roll notes={notes} upTo={n} active={n - 1} />
      <p className="mono text-[12px] text-text-2">
        {(d?.count ?? 0).toLocaleString()} notes, about {mins < 1 ? 'a minute' : `${Math.round(mins)} minutes`} long
      </p>
    </div>
  )
}
