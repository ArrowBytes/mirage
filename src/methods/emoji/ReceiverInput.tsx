import { useState } from 'react'
import { ALPHABET, symbols } from './codec'
import type { ReceiverInputProps } from '../types'

export default function EmojiInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const syms = symbols(text)
  const count = syms.length
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">Paste the emoji</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          className={`well w-full resize-none p-4 text-[26px] leading-[1.35] tracking-[0.08em] outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
          aria-describedby="emoji-count"
        />
      </label>
      <div className="flex items-center justify-between gap-3">
        <span id="emoji-count" className="mono text-[12px] text-text-2">
          {count} of 29{error?.position !== undefined ? ` · check emoji ${error.position + 1}` : ''}
        </span>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Hide picker' : 'Pick by hand'}
        </button>
      </div>
      {open && (
        <div className="well grid max-h-64 grid-cols-[repeat(auto-fill,minmax(40px,1fr))] overflow-y-auto p-2" role="listbox" aria-label="All emoji Mirage uses">
          {ALPHABET.map((e) => (
            <button type="button" key={e} role="option" aria-selected={false} className="grid h-11 place-items-center rounded-lg text-[22px] hover:bg-white/5" onClick={() => setText((t) => t + e)}>
              {e}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={count < 29}>
          Use these emoji
        </button>
        {text && (
          <button type="button" className="btn btn-ghost" onClick={() => setText((t) => Array.from(t).slice(0, -1).join(''))}>
            Delete last
          </button>
        )}
      </div>
    </form>
  )
}
