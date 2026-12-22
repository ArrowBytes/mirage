import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The only step transition: the outgoing screen shimmers away through a heat haze
 * (SVG displacement over the real DOM) while the next one fades up.
 * Both screens stay keyed by step, so the outgoing one is never remounted.
 */
export function MirageStage({ stepKey, children }: { stepKey: string; children: ReactNode }) {
  const [leaving, setLeaving] = useState<{ key: string; node: ReactNode } | null>(null)
  const prevKey = useRef(stepKey)
  const prevNode = useRef(children)
  const entered = useRef(false)

  // Captured synchronously during render so the outgoing node is the last one shown.
  let out = leaving
  if (prevKey.current !== stepKey && (!leaving || leaving.key !== prevKey.current)) {
    out = { key: prevKey.current, node: prevNode.current }
  }

  useLayoutEffect(() => {
    if (prevKey.current === stepKey) {
      prevNode.current = children
      return
    }
    const outgoing = { key: prevKey.current, node: prevNode.current }
    prevKey.current = stepKey
    prevNode.current = children
    entered.current = true
    setLeaving(outgoing)
  })

  // Runs once per transition. Keyed on the leaving screen, so re-renders during the
  // haze can't cancel it (they used to, which left the old screen in the page for good).
  const leavingKey = leaving?.key
  useEffect(() => {
    if (!leavingKey) return
    const disp = document.getElementById('mirage-disp')
    const turb = document.getElementById('mirage-turb')
    const dur = reduced() ? 1 : 300
    const t0 = performance.now()
    let raf = 0
    const done = () => {
      disp?.setAttribute('scale', '0')
      setLeaving((l) => (l?.key === leavingKey ? null : l))
    }
    const tick = (now: number) => {
      const f = Math.min(1, (now - t0) / dur)
      disp?.setAttribute('scale', String(reduced() ? 0 : 34 * Math.sin(f * Math.PI * 0.9)))
      turb?.setAttribute('baseFrequency', `${0.006 + f * 0.004} ${0.045 + f * 0.03}`)
      if (f < 1) raf = requestAnimationFrame(tick)
      else done()
    }
    raf = requestAnimationFrame(tick)
    const fallback = setTimeout(done, dur + 400) // background tabs pause animation frames
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(fallback)
    }
  }, [leavingKey])

  const items: { key: string; node: ReactNode; leaving: boolean }[] = []
  if (out && out.key !== stepKey) items.push({ key: out.key, node: out.node, leaving: true })
  items.push({ key: stepKey, node: children, leaving: false })

  return (
    <div className="relative">
      {items.map((it) =>
        it.leaving ? (
          <div key={it.key} inert aria-hidden="true" className="haze-out pointer-events-none absolute inset-x-0 top-0 animate-[haze-out_300ms_ease-in_forwards]">
            {it.node}
          </div>
        ) : (
          <div key={it.key} className={entered.current || out ? 'animate-[haze-in_340ms_var(--ease-spring)_both] [animation-delay:90ms]' : ''}>
            {it.node}
          </div>
        ),
      )}
    </div>
  )
}
