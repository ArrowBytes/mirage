import { play } from '../../sound'
import { Pending } from '../shared/Reveal'
import { useSequence } from '../shared/useSequence'
import type { AnimationProps } from '../types'

/** The cover message appears; a counter shows the invisible characters being tucked in. */
export default function InvisibleAnimation({ output, progress, skip, reducedMotion, onDone }: AnimationProps) {
  const d = output?.display as { cover?: string; hiddenChars?: number } | undefined
  const n = useSequence(24, 3600, !!output, skip || reducedMotion, (i) => i % 4 === 0 && play('spark', i / 24), onDone)
  if (!output || !d) return <Pending progress={progress} label="Writing the message" />
  const shown = Math.round(((d.hiddenChars ?? 0) * n) / 24)
  return (
    <div className="space-y-4">
      <p className="panel-raised relative inline-block max-w-full rounded-[20px] rounded-bl-[6px] px-5 py-3.5 text-[18px]">
        <span>{Array.from(d.cover ?? '')[0]}</span>
        <span className="mx-px inline-block h-[1em] w-[2px] translate-y-[3px] animate-pulse bg-[var(--irid)]" aria-hidden="true" />
        <span>{Array.from(d.cover ?? '').slice(1).join('')}</span>
      </p>
      <p className="mono text-[12px] text-text-2" aria-live="polite">
        {shown.toLocaleString()} invisible characters inside
      </p>
    </div>
  )
}
