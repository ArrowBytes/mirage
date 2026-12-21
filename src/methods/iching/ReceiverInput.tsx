import { useState } from 'react'
import type { ReceiverInputProps } from '../types'
import { COUNT, glyph, NAMES, parseHexagrams } from './codec'
import { Hexagram } from './Hexagram'

/** Paste box plus the 64-hexagram chart. */
export default function IChingInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const vals = parseHexagrams(text)
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">Hexagrams (or their numbers, 1 to 64)</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          className={`well w-full resize-none p-4 text-[22px] leading-snug tracking-[0.06em] outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
        />
      </label>
      <p className="mono text-[12px] text-text-2" aria-live="polite">
        {vals.length} of {COUNT}
        {error?.position !== undefined ? ` · check hexagram ${error.position + 1}` : ''}
      </p>
      <div className="well grid max-h-72 grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1 overflow-y-auto p-2" role="group" aria-label="Pick a hexagram">
        {NAMES.map((name, v) => (
          <button
            type="button"
            key={v}
            className="flex min-h-11 flex-col items-center gap-1 rounded-lg py-2 hover:bg-white/5"
            aria-label={`${v + 1}. ${name}`}
            title={`${v + 1}. ${name}`}
            onClick={() => setText((t) => (/^[\d\s,]+$/.test(t.trim()) && t.trim() ? `${t.trim()}, ${v + 1}` : t + glyph(v)))}
          >
            <Hexagram v={v} size={26} />
            <span className="mono text-[10px] text-text-3">{v + 1}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={vals.length < COUNT}>
          Use these hexagrams
        </button>
      </div>
    </form>
  )
}
