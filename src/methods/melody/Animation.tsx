import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { noteName, PITCHES, type Note } from './music'
import { Roll } from './Roll'

/** The tune is written onto a piano roll, each note sounding as it lands (sped up). */
export default function MelodyAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const notes: Note[] = (output?.display as { notes?: Note[] })?.notes ?? []
  const n = useSequence(notes.length, 6000, !!output, skip || reducedMotion, (i) => play('note', PITCHES[notes[i].pitch]), onDone)
  return (
    <div className="space-y-3" role="img" aria-label={n >= notes.length ? `Your key as a melody of ${notes.length} notes` : 'Writing the melody'}>
      <Roll notes={notes} upTo={n} active={n < notes.length ? n - 1 : -1} />
      <p className="mono flex flex-wrap gap-x-2 gap-y-0.5 text-[12px]" aria-hidden="true">
        {notes.map((x, i) => (
          <span key={i} className={i < n ? 'text-text-2' : 'text-text-3/30'}>
            {noteName(x)}
          </span>
        ))}
      </p>
    </div>
  )
}
