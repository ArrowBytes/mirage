import { useCallback } from 'react'
import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'
import { Board } from './Board'
import type { PlayedMove } from './engine'

/** The board plays the key at high speed: glide, wooden click, sparks on captures. */
export default function ChessAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const moves: PlayedMove[] = (output?.display as { moves?: PlayedMove[] })?.moves ?? []
  const upto = useSequence(moves.length, 5600, !!output, skip || reducedMotion, undefined, onDone)
  const onMove = useCallback((m: PlayedMove, i: number) => {
    play('wood', ((i * 37) % 10) / 10)
    if (m.captured) play('spark', 0.5)
  }, [])
  return (
    <div className="mx-auto w-full max-w-[min(360px,50dvh)]">
      <Board moves={moves} upto={upto} onMove={onMove} />
      <p className="mono mt-3 text-center text-[12px] text-text-2" aria-live="off">
        {upto > 0 ? `${Math.ceil(upto / 2)}. ${moves[upto - 1].san}` : '\u00a0'}
        <span className="text-text-3"> · move {upto} of {moves.length}</span>
      </p>
    </div>
  )
}
