import { useState } from 'react'
import type { ReceiverInputProps } from '../types'
import { Card } from './Card'
import { cardName, parseCard, SUITS, tokenizeCards, TOTAL } from './codec'

/** Paste box plus a 52-card picker. Cards already used in the current deck are dimmed. */
export default function CardsInput({ onSubmit, error }: ReceiverInputProps) {
  const [text, setText] = useState('')
  const toks = tokenizeCards(text)
  const ids = toks.map(parseCard)
  const inDeck2 = ids.length >= 52
  const used = new Set(inDeck2 ? ids.slice(52) : ids.slice(0, 52))
  const add = (c: number) => setText((t) => (t.trim() ? t.trim() + ' ' : '') + cardName(c))
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ kind: 'text', text })
      }}
    >
      <label className="block">
        <span className="mb-2 block text-[13px] text-text-2">Cards, in order</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="A♠ 10♥ QD 7c …"
          className={`well mono w-full resize-none p-4 text-[14px] leading-relaxed outline-none ${error ? 'ring-1 ring-danger/60' : ''}`}
          aria-describedby="cards-count"
        />
      </label>
      <p id="cards-count" className="mono text-[12px] text-text-2" aria-live="polite">
        {ids.length} of {TOTAL} · {inDeck2 ? 'second deck' : 'first deck'}
        {error?.position !== undefined ? ` · check card ${error.position + 1}` : ''}
      </p>
      <div className="well space-y-1.5 overflow-x-auto p-2" role="group" aria-label="Pick a card">
        {SUITS.map((_, s) => (
          <div key={s} className="flex gap-1">
            {Array.from({ length: 13 }, (_, r) => s * 13 + r).map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => add(c)}
                className="rounded-[8px] p-0 transition-transform hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
                aria-label={`Add ${cardName(c)}`}
                disabled={ids.length >= TOTAL}
              >
                <Card c={c} size="sm" dim={used.has(c)} />
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-chrome" disabled={ids.length < TOTAL}>
          Use these cards
        </button>
        {text && (
          <button type="button" className="btn btn-ghost" onClick={() => setText(toks.slice(0, -1).join(' '))}>
            Remove last
          </button>
        )}
      </div>
    </form>
  )
}
