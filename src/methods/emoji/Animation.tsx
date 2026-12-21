import { useMemo } from 'react'
import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { ALPHABET } from './codec'

/** Slot-machine reels landing one by one on the real emoji. */
export default function EmojiAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const list: string[] = (output?.display as { emoji?: string[] })?.emoji ?? []
  const n = useSequence(list.length, 5200, !!output, skip || reducedMotion, (i) => play('tick', 0.3 + (i % 5) / 8), onDone)
  return (
    <div className="flex flex-wrap gap-1.5" role="img" aria-label={n >= list.length ? `Your key: ${list.join('')}` : 'Spinning emoji reels'}>
      {list.map((e, i) => (
        <Reel key={i} final={e} landed={i < n} spinning={i >= n && i < n + 6} seed={i} />
      ))}
    </div>
  )
}

function Reel({ final, landed, spinning, seed }: { final: string; landed: boolean; spinning: boolean; seed: number }) {
  const strip = useMemo(() => Array.from({ length: 8 }, (_, k) => ALPHABET[(seed * 131 + k * 97) % 1024]), [seed])
  return (
    <span className="well relative grid h-12 w-10 place-items-center overflow-hidden rounded-[12px] text-[24px]" aria-hidden="true">
      {landed ? (
        <span className="animate-[land_380ms_var(--ease-spring)]">{final}</span>
      ) : spinning ? (
        <span className="flex animate-[spin-reel_260ms_linear_infinite] flex-col leading-[48px]">
          {strip.map((s, k) => (
            <span key={k} className="blur-[1.2px]">{s}</span>
          ))}
        </span>
      ) : (
        <span className="h-1 w-3 rounded-full bg-white/10" />
      )}
      <span className="pointer-events-none absolute inset-0 rounded-[12px] bg-[linear-gradient(180deg,rgba(0,0,0,.55),transparent_30%,transparent_70%,rgba(0,0,0,.55))]" />
    </span>
  )
}
