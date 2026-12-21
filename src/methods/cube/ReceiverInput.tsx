import { useState } from 'react'
import type { ReceiverInputProps } from '../types'
import { FACES, MOVES, parseMoves, TURNS } from './codec'

/** Paste box plus an 18-move keypad. */
export default function CubeInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const count = parseMoves(text).length
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">Moves, in order</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="R U2 F' L …"
          className={`well mono w-full resize-none p-4 text-[14px] leading-relaxed outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
        />
      </label>
      <p className="mono text-[12px] text-text-2" aria-live="polite">
        {count} of {MOVES}
        {error?.position !== undefined ? ` · check move ${error.position + 1}` : ''}
      </p>
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Add a move">
        {TURNS.map((t) =>
          FACES.map((f) => (
            <button type="button" key={f + t} className="btn btn-metal mono min-h-11 px-0 text-[14px]" onClick={() => setText((x) => (x.trim() ? x.trim() + ' ' : '') + f + t)}>
              {f + t}
            </button>
          )),
        )}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={count < MOVES}>
          Use these moves
        </button>
        {text && (
          <button type="button" className="btn btn-ghost" onClick={() => setText((x) => x.trim().split(/\s+/).slice(0, -1).join(' '))}>
            Remove last
          </button>
        )}
      </div>
    </form>
  )
}
