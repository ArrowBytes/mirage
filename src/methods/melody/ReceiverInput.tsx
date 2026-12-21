import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import type { ReceiverInputProps } from '../types'
import { LENGTH_CODES, LENGTH_NAMES, NOTE_COUNT, parseNotes, PITCHES } from './music'

/** Drop the sound/MIDI file, or type the notes (with a keyboard to help). */
export default function MelodyInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const [len, setLen] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const count = parseNotes(text).length
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <button type="button" className="btn btn-metal w-full justify-center" onClick={() => fileRef.current?.click()}>
        <Upload size={16} strokeWidth={1.6} /> Choose the sound or MIDI file
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.wav,.mid,.midi"
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) onSubmit({ kind: 'file', name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) })
        }}
      />
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">Or type the notes</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="E4q G4e A4h …"
          className={`well mono w-full resize-none p-4 text-[14px] leading-relaxed outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
        />
      </label>
      <p className="mono text-[12px] text-text-2" aria-live="polite">
        {count} of {NOTE_COUNT}
        {error?.position !== undefined ? ` · check note ${error.position + 1}` : ''}
      </p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Note length">
        {LENGTH_NAMES.map((name, i) => (
          <button type="button" role="radio" aria-checked={len === i} key={name} onClick={() => setLen(i)} className={`btn min-h-11 px-3 text-[13px] ${len === i ? 'btn-chrome' : 'btn-ghost'}`}>
            {name} ({LENGTH_CODES[i]})
          </button>
        ))}
      </div>
      <div className="grid grid-cols-8 gap-1" role="group" aria-label="Add a note">
        {PITCHES.map((p) => (
          <button type="button" key={p} className="btn btn-metal mono min-h-11 px-0 text-[12px]" onClick={() => setText((x) => (x.trim() ? x.trim() + ' ' : '') + p + LENGTH_CODES[len])}>
            {p}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={count < NOTE_COUNT}>
          Use these notes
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
