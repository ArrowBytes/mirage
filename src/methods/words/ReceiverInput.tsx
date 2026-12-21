import { useMemo, useRef, useState } from 'react'
import { WORDS, wordIndex, tokenize } from './codec'
import type { ReceiverInputProps } from '../types'

/** 23 slots with autocomplete; paste fills them all. */
export default function WordsInput({ onSubmit, error }: ReceiverInputProps) {
  const [vals, setVals] = useState<string[]>(Array(23).fill(''))
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const [focus, setFocus] = useState(-1)

  const setAt = (i: number, v: string) => {
    const toks = tokenize(v)
    if (toks.length > 1) {
      const next = vals.slice()
      toks.slice(0, 23 - i).forEach((t, k) => (next[i + k] = t))
      setVals(next)
      refs.current[Math.min(22, i + toks.length)]?.focus()
      return
    }
    const next = vals.slice()
    next[i] = v.toLowerCase().trim()
    setVals(next)
  }
  const sugg = useMemo(() => {
    const v = vals[focus] ?? ''
    if (focus < 0 || v.length < 2 || wordIndex(v) !== undefined) return []
    return WORDS.filter((w) => w.startsWith(v)).slice(0, 5)
  }, [vals, focus])

  const filled = vals.filter(Boolean).length
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text: vals.join(' ') })
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {vals.map((v, i) => {
          const bad = (v && wordIndex(v) === undefined) || error?.position === i
          return (
            <label key={i} className={`well flex items-center gap-2 px-3 ${bad ? 'ring-1 ring-danger/60' : ''}`}>
              <span className="mono w-5 text-right text-[11px] text-text-3">{i + 1}</span>
              <input
                ref={(el) => {
                  refs.current[i] = el
                }}
                value={v}
                onChange={(e) => setAt(i, e.target.value)}
                onFocus={() => setFocus(i)}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && v) {
                    if (e.key === ' ' || i < 22) e.preventDefault()
                    if (sugg.length === 1) setAt(i, sugg[0])
                    refs.current[i + 1]?.focus()
                  }
                }}
                aria-label={`Word ${i + 1}`}
                aria-invalid={bad || undefined}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                className="h-11 w-full min-w-0 bg-transparent text-[15px] outline-none"
              />
            </label>
          )
        })}
      </div>
      <div className="flex min-h-8 flex-wrap gap-2" aria-live="polite">
        {sugg.map((s) => (
          <button
            type="button"
            key={s}
            className="btn btn-metal min-h-9 px-3 text-[13px]"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setAt(focus, s)
              refs.current[focus + 1]?.focus()
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <button className="btn btn-chrome" disabled={filled < 23}>
        Use these words
      </button>
    </form>
  )
}
