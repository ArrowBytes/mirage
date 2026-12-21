import { play } from '../../sound'
import { LinesReveal, useTextOf } from '../shared/Reveal'
import type { AnimationProps } from '../types'

export default function GamesAnimation(p: AnimationProps) {
  const lines = useTextOf(p, 30)
  const count = (p.output?.display as { games?: number })?.games
  return (
    <div className="space-y-3">
      <LinesReveal p={p} lines={lines} label="Playing the games" sound={(i) => play('wood', (i % 5) / 5)} render={(l) => <span className={l.startsWith('[') ? 'text-text-3' : 'text-text'}>{l}</span>} />
      {count && <p className="mono text-[12px] text-text-2">{count} games in all</p>}
    </div>
  )
}
