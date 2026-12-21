import { useState } from 'react'
import type { ReceiverInputProps } from '../types'
import { COUNT, parseBases } from './codec'

/** Paste box plus four big letter keys. */
export default function DnaInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const count = parseBases(text).length
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">The letters, in order</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.toUpperCase())}
          rows={4}
          placeholder="GATTACA …"
          className={`well mono w-full resize-none p-4 text-[14px] leading-relaxed tracking-[0.12em] outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
        />
      </label>
      <p className="mono text-[12px] text-text-2" aria-live="polite">
        {count} of {COUNT}
        {error?.position !== undefined ? ` · check letter ${error.position + 1}` : ''}
      </p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Add a letter">
        {'ACGT'.split('').map((b) => (
          <button type="button" key={b} className="btn btn-metal mono min-h-12 text-[18px]" onClick={() => setText((t) => t + b)}>
            {b}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={count < COUNT}>
          Use these letters
        </button>
        {text && (
          <button type="button" className="btn btn-ghost" onClick={() => setText((t) => t.replace(/\s+$/, '').slice(0, -1))}>
            Delete last
          </button>
        )}
      </div>
    </form>
  )
}
