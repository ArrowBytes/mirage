import { useEffect, useState } from 'react'
import { play } from '../../sound'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz#%&*+=<>/'

/** Words type out with a glitch-decrypt: letters scramble, then lock in place. */
export default function WordsAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const list: string[] = (output?.display as { words?: string[] })?.words ?? []
  const n = useSequence(list.length, 4200, !!output, skip || reducedMotion, (i) => play('tick', (i % 7) / 7), onDone)
  return (
    <ol className="grid grid-cols-3 gap-x-5 gap-y-2.5 sm:grid-cols-4" aria-label="Your key as words">
      {list.map((w, i) => (
        <li key={i} className="flex items-baseline gap-2">
          <span className="mono w-5 text-right text-[11px] text-text-3">{i + 1}</span>
          <Scramble word={w} state={i < n ? 'done' : i === n ? 'active' : 'hidden'} />
        </li>
      ))}
    </ol>
  )
}

function Scramble({ word, state }: { word: string; state: 'hidden' | 'active' | 'done' }) {
  const [txt, setTxt] = useState('')
  useEffect(() => {
    if (state === 'done') return setTxt(word)
    if (state === 'hidden') return setTxt('')
    const id = setInterval(() => {
      setTxt(Array.from(word, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]).join(''))
    }, 40)
    return () => clearInterval(id)
  }, [state, word])
  return (
    <span className={`text-[15px] font-medium tracking-[0.01em] transition-colors duration-300 ${state === 'done' ? 'text-text' : 'text-irid-3/80'}`}>
      {txt || '\u00a0'}
    </span>
  )
}
