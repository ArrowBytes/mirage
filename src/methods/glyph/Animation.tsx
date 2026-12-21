import { play } from '../../sound'
import { Pending } from '../shared/Reveal'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

export default function GlyphAnimation({ output, progress, skip, reducedMotion, onDone }: AnimationProps) {
  const chars = Array.from((output?.text ?? '').slice(0, 480))
  const n = useSequence(chars.length, 4000, !!output, skip || reducedMotion, (i) => i % 24 === 0 && play('tick', (i % 96) / 96), onDone)
  if (!output) return <Pending progress={progress} label="Writing the glyphs" />
  return (
    <p className="well max-h-[52vh] overflow-hidden break-all rounded-[18px] p-4 text-[17px] leading-[1.5] tracking-[0.04em]" aria-label="Your file as glyph text">
      {chars.map((c, i) => (
        <span key={i} className={i < n ? 'text-text' : 'text-text-3/10'}>
          {c}
        </span>
      ))}
    </p>
  )
}
