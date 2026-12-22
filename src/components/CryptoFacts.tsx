import { ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CRYPTO_FACTS } from '../data/cryptoFacts'
import { cx } from './ui'

const EVERY_MS = 10_000

/** A fresh shuffled order (Fisher–Yates), so every fact shows once before any repeats. */
function shuffled(n: number, avoidFirst?: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (avoidFirst !== undefined && a[0] === avoidFirst && n > 1) [a[0], a[1]] = [a[1], a[0]]
  return a
}

/**
 * Rotating cryptography facts. Changes every 10 s; pauses on hover, keyboard focus,
 * a hidden tab, or the pause button (WCAG 2.2.2). Not a live region: it would talk over people.
 */
export function CryptoFacts({ className }: { className?: string }) {
  const order = useRef(shuffled(CRYPTO_FACTS.length))
  const [pos, setPos] = useState(0)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false) // hover or focus inside
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden)

  const next = () =>
    setPos((p) => {
      if (p + 1 < order.current.length) return p + 1
      order.current = shuffled(CRYPTO_FACTS.length, order.current[p])
      return 0
    })

  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const running = !paused && !held && !hidden
  useEffect(() => {
    if (!running) return
    const t = setTimeout(next, EVERY_MS)
    return () => clearTimeout(t)
  }, [running, pos])

  const fact = CRYPTO_FACTS[order.current[pos]]
  return (
    <section
      aria-label="Cryptography facts"
      className={cx('panel relative flex items-start gap-3 rounded-[18px] py-3 pl-4 pr-2', className)}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.12em] text-text-3">
          <span className="inline-block h-1.5 w-1.5 rounded-full [background:var(--irid)]" aria-hidden="true" />
          Crypto fact
          <span className="sr-only">
            {pos + 1} of {CRYPTO_FACTS.length}
          </span>
        </p>
        <p key={pos} className="fact-in mt-1 min-h-[5.5em] text-[13.5px] leading-snug text-text sm:min-h-0 sm:text-[14.5px]">
          {fact}
        </p>
        {running && (
          <span key={`bar-${pos}`} aria-hidden="true" className="fact-timer mt-2.5 block h-px origin-left bg-white/20" style={{ animationDuration: `${EVERY_MS}ms` }} />
        )}
      </div>
      <div className="flex shrink-0 flex-col">
        <button type="button" onClick={() => setPaused((p) => !p)} className="btn btn-ghost h-11 w-11 p-0" aria-label={paused ? 'Resume facts' : 'Pause facts'} aria-pressed={paused}>
          {paused ? <Play size={15} strokeWidth={1.8} /> : <Pause size={15} strokeWidth={1.8} />}
        </button>
        <button type="button" onClick={next} className="btn btn-ghost h-11 w-11 p-0" aria-label="Next fact">
          <ChevronRight size={17} strokeWidth={1.8} />
        </button>
      </div>
    </section>
  )
}
