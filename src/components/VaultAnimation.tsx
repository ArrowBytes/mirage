import { useEffect, useState } from 'react'
import { play } from '../sound'
import type { AnimationProps } from '../methods/types'

/**
 * For password and link locks: the real ciphertext streams past as hex,
 * driven by the real encryption progress, and settles into a sealed block.
 */
export default function VaultAnimation({ progress, skip, onDone, reducedMotion, sample }: AnimationProps & { sample?: Uint8Array }) {
  const [rows, setRows] = useState<string[]>([])
  useEffect(() => {
    if (!sample) return
    const hex = Array.from(sample.subarray(0, 192), (b) => b.toString(16).padStart(2, '0'))
    const out: string[] = []
    for (let i = 0; i < hex.length; i += 12) out.push(hex.slice(i, i + 12).join(' '))
    setRows(out)
  }, [sample])
  const shown = Math.ceil(Math.max(progress, sample ? 1 : 0) * rows.length)
  useEffect(() => {
    if (!sample) return
    if (skip || reducedMotion) return onDone()
    let i = 0
    const id = setInterval(() => {
      play('tick', (i % 8) / 8)
      if (++i >= 16) {
        clearInterval(id)
        setTimeout(onDone, 500)
      }
    }, 140)
    return () => clearInterval(id)
  }, [sample, skip, reducedMotion, onDone])
  return (
    <div className="mono mx-auto max-w-[460px] text-[12.5px] leading-[1.9] text-text-3" aria-hidden="true">
      {rows.slice(0, shown).map((r, i) => (
        <div key={i} className={i === shown - 1 ? 'irid-text' : ''}>
          {r}
        </div>
      ))}
    </div>
  )
}
