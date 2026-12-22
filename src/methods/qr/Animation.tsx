import { useEffect, useRef, useState } from 'react'
import { play } from '../../sound'
import type { AnimationProps } from '../types'
import { qrMatrix } from './render'

/** Modules assemble from drifting particles, then the finished code settles. */
export default function QrAnimation({ output, skip, onDone, reducedMotion }: AnimationProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [png, setPng] = useState<string | null>(null)
  const link = (output?.display as { link?: string })?.link

  useEffect(() => {
    const f = output?.files.find((x) => x.type === 'image/png')
    if (!f) return
    const url = URL.createObjectURL(new Blob([f.data as BlobPart], { type: 'image/png' }))
    setPng(url)
    return () => URL.revokeObjectURL(url)
  }, [output])

  useEffect(() => {
    if (!link) return
    let raf = 0
    let alive = true
    qrMatrix(link).then((m) => {
      if (!alive) return
      const canvas = ref.current!
      const ctx = canvas.getContext('2d')!
      const S = canvas.width
      const n = m.length
      const cell = (S * 0.88) / n
      const off = (S - cell * n) / 2
      const targets: { x: number; y: number }[] = []
      m.forEach((row, r) => row.forEach((d, c) => d && targets.push({ x: off + c * cell, y: off + r * cell })))
      const parts = targets.map((t, i) => {
        const a = (i * 2.399) % (Math.PI * 2)
        const rad = S * (0.5 + ((i * 7919) % 100) / 180)
        return { t, sx: S / 2 + Math.cos(a) * rad, sy: S / 2 + Math.sin(a) * rad, delay: (i / targets.length) * 0.55 + ((i * 31) % 17) / 100 }
      })
      const dur = skip || reducedMotion ? 1 : 3600
      const t0 = performance.now()
      let ticks = 0
      const frame = (now: number) => {
        const f = Math.min(1, (now - t0) / dur)
        ctx.clearRect(0, 0, S, S)
        for (const p of parts) {
          const k = Math.min(1, Math.max(0, (f - p.delay) / 0.4))
          const e = 1 - Math.pow(1 - k, 3)
          const x = p.sx + (p.t.x - p.sx) * e
          const y = p.sy + (p.t.y - p.sy) * e
          const sz = cell * (0.35 + 0.65 * e)
          ctx.globalAlpha = 0.25 + 0.75 * e
          ctx.fillStyle = e >= 1 ? '#eceef2' : `hsl(${(200 + p.delay * 300) % 360} 90% 72%)`
          ctx.beginPath()
          ctx.roundRect(x + (cell - sz) / 2, y + (cell - sz) / 2, sz, sz, sz * 0.3)
          ctx.fill()
        }
        const nt = Math.floor(f * 24)
        while (ticks < nt) play('tick', (ticks++ % 6) / 6)
        if (f < 1) raf = requestAnimationFrame(frame)
        else setTimeout(onDone, 500)
      }
      raf = requestAnimationFrame(frame)
    })
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [link, skip, reducedMotion, onDone])

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(300px,46dvh)]">
      <canvas ref={ref} width={600} height={600} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {png && <img src={png} alt="QR code holding your key" className="absolute inset-0 h-full w-full rounded-[18px] opacity-0 transition-opacity duration-700 [&.on]:opacity-100" onLoad={(e) => setTimeout(() => e.currentTarget?.classList.add('on'), skip || reducedMotion ? 0 : 3700)} />}
    </div>
  )
}
