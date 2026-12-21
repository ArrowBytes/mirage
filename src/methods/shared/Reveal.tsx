import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSequence } from './useSequence'
import type { AnimationProps } from '../types'

/** While the real encoder runs: a shimmer tied to real progress. Then: reveal the real output. */
export function Pending({ progress, label }: { progress: number; label: string }) {
  return (
    <div className="well relative grid h-56 place-items-center overflow-hidden rounded-[18px]" role="status" aria-label={label}>
      <div className="absolute inset-y-0 left-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,.06))]" style={{ width: `${Math.round(progress * 100)}%` }} />
      <span className="mono relative text-[12px] text-text-2">
        {label} · {Math.round(progress * 100)}%
      </span>
    </div>
  )
}

/** Uses the output's first file as an object URL. */
export function useFileUrl(output: AnimationProps['output'], type?: RegExp) {
  const f = output?.files.find((x) => !type || type.test(x.type))
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!f) return
    const u = URL.createObjectURL(new Blob([f.data as BlobPart], { type: f.type }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [f])
  return { url, file: f }
}

/** Reveals a picture top to bottom in `steps` bands. */
export function ImageReveal({ p, label, sound }: { p: AnimationProps; label: string; sound?: (i: number) => void }) {
  const { url } = useFileUrl(p.output, /^image\//)
  const n = useSequence(40, 4200, !!url, p.skip || p.reducedMotion, sound, p.onDone)
  if (!url) return <Pending progress={p.progress} label={label} />
  return (
    <div className="well relative overflow-hidden rounded-[18px]">
      <img src={url} alt="The picture your file is hidden in" className="block max-h-[52vh] w-full object-contain" style={{ clipPath: `inset(0 0 ${100 - (n / 40) * 100}% 0)` }} />
      {n < 40 && <div className="absolute inset-x-0 h-px bg-[var(--irid)]" style={{ top: `${(n / 40) * 100}%` }} aria-hidden="true" />}
    </div>
  )
}

/** Reveals lines of text one by one. */
export function LinesReveal({ p, lines, label, render, ms = 4200, sound }: { p: AnimationProps; lines: string[]; label: string; render?: (l: string, i: number) => ReactNode; ms?: number; sound?: (i: number) => void }) {
  const n = useSequence(lines.length, ms, !!p.output, p.skip || p.reducedMotion, sound, p.onDone)
  if (!p.output) return <Pending progress={p.progress} label={label} />
  return (
    <pre className="well mono max-h-[52vh] overflow-hidden whitespace-pre-wrap break-all rounded-[18px] p-4 text-[12px] leading-relaxed text-text-2" aria-label={label}>
      {lines.slice(0, n).map((l, i) => (
        <div key={i}>{render ? render(l, i) : l}</div>
      ))}
    </pre>
  )
}

export function useTextOf(p: AnimationProps, max = 40): string[] {
  return useMemo(() => {
    const f = p.output?.files[0]
    const t = p.output?.text ?? (f ? new TextDecoder().decode(f.data.subarray(0, 6000)) : '')
    return t.split(/\r?\n/).slice(0, max)
  }, [p.output, max])
}
