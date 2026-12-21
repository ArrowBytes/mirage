import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { Card, CardBack } from './Card'
import { cardName } from './codec'

/** The deck is dealt card by card onto the table, in key order. */
export default function CardsAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const cards: number[] = (output?.display as { cards?: number[] })?.cards ?? []
  const n = useSequence(cards.length, 6400, !!output, skip || reducedMotion, (i) => i % 2 === 0 && play('flick', (i % 9) / 9), onDone)
  const deck = (from: number, to: number, label: string) => (
    <div>
      <p className="mb-2 text-[12px] text-text-3">{label}</p>
      <div className="flex flex-wrap gap-1">
        {cards.slice(from, to).map((c, k) => {
          const i = from + k
          return i < n ? (
            <Card key={i} c={c} size="sm" className="animate-[land_320ms_var(--ease-spring)]" />
          ) : (
            <span key={i} className="inline-block h-[46px] w-[33px] rounded-[7px] border border-dashed border-white/[0.06]" aria-hidden="true" />
          )
        })}
      </div>
    </div>
  )
  return (
    <div className="space-y-4" role="img" aria-label={n >= cards.length ? `Your key: ${cards.map(cardName).join(' ')}` : 'Dealing the cards'}>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="relative h-[62px] w-[48px]">
          {[0, 1, 2].map((k) => (
            <CardBack key={k} className={`absolute ${n >= cards.length ? 'opacity-0' : ''} transition-opacity`} />
          ))}
        </span>
        <span className="mono text-[12px] text-text-2">
          {Math.min(n, cards.length)} / {cards.length || 64}
        </span>
      </div>
      {deck(0, 52, 'Deck one, all 52 cards')}
      {deck(52, 64, 'Deck two, first 12 cards')}
    </div>
  )
}
