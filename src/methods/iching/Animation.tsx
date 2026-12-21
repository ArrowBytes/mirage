import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { glyph, NAMES } from './codec'
import { Hexagram } from './Hexagram'

/** Hexagrams are cast line by line, bottom to top, like a coin reading. */
export default function IChingAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const hex: number[] = (output?.display as { hex?: number[] })?.hex ?? []
  const lines = useSequence(hex.length * 6, 6400, !!output, skip || reducedMotion, (i) => i % 6 === 5 && play('coin', (hex[(i / 6) | 0] % 8) / 8), onDone)
  return (
    <div role="img" aria-label={lines >= hex.length * 6 ? `Your key: ${hex.map(glyph).join('')}` : 'Casting the hexagrams'}>
      <div className="grid grid-cols-8 gap-x-3 gap-y-3 sm:grid-cols-12" aria-hidden="true">
        {hex.map((v, i) => (
          <span key={i} title={`${v + 1}. ${NAMES[v]}`} className="grid place-items-center">
            <Hexagram v={v} shown={Math.max(0, Math.min(6, lines - i * 6))} size={30} />
          </span>
        ))}
      </div>
    </div>
  )
}
