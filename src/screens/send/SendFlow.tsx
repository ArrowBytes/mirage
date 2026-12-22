import { ArrowLeft } from 'lucide-react'
import { useCallback, useState } from 'react'
import { MirageStage } from '../../components/MirageStage'
import { FileCard } from '../../components/FileCard'
import { cx } from '../../components/ui'
import { MercuryAnchor } from '../../mercury/Anchor'
import { byId } from '../../methods/registry'
import type { FileMeta } from '../../methods/types'
import type { JobResult, SendConfig } from './job'
import { FileStep, LockStep, LookStep, MethodStep, needsLook, PlatformStep } from './Steps'
import { ResultStep } from './Result'
import { WorkStep } from './Work'

const STEPS = ['file', 'platform', 'method', 'look', 'lock', 'work', 'result'] as const
type Step = (typeof STEPS)[number]
const DOTS: Step[] = ['file', 'platform', 'method', 'look', 'lock']
const DOT_LABEL: Record<string, string> = { file: 'File', platform: 'Apps', method: 'Disguise', look: 'Look', lock: 'Lock' }

export function SendFlow({ file, meta, onExit }: { file: File; meta: FileMeta & { head: Uint8Array }; onExit: () => void }) {
  const [step, setStep] = useState<Step>('file')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<JobResult | null>(null)
  const [cfg, setCfg] = useState<SendConfig>({
    file,
    meta,
    platforms: [],
    mode: 'transform',
    methodId: '',
    lockCarrierId: 'emoji',
    keyStyle: 'password',
    password: '',
    note: '',
  })
  const set = useCallback((p: Partial<SendConfig>) => setCfg((c) => ({ ...c, ...p })), [])
  const idx = STEPS.indexOf(step)
  const go = (s: Step) => {
    setError(null)
    setStep(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  // The look step only applies to disguises with a cover or a file name.
  const skip = (s: Step) => s === 'look' && !needsLook(cfg)
  const next = () => go(STEPS.slice(idx + 1).find((s) => !skip(s))!)
  const back = () => (idx === 0 ? onExit() : go([...STEPS.slice(0, idx)].reverse().find((s) => !skip(s))!))
  const onDone = useCallback((r: JobResult) => {
    setResult(r)
    setStep('result')
  }, [])
  const onError = useCallback((m: string) => {
    setError(m)
    setStep('lock')
  }, [])

  const configuring = DOTS.includes(step)
  const dots = DOTS.filter((d) => !skip(d))
  const method = byId(cfg.methodId)
  const props = { cfg, set, next }
  return (
    <main className="mx-auto w-full max-w-[1560px] px-5 pb-3 pt-1 sm:px-10 sm:pb-20 sm:pt-10 lg:px-16">
      <div className={cx('mb-2 min-h-11 items-center justify-between gap-4 sm:mb-10 sm:flex', step === 'work' || step === 'result' ? 'hidden pt-2' : 'flex')}>
        {step !== 'work' && step !== 'result' ? (
          <button onClick={back} className="btn btn-ghost -ml-3">
            <ArrowLeft size={17} strokeWidth={1.6} /> Back
          </button>
        ) : (
          <span />
        )}
        {configuring && (
          <ol className="flex items-center gap-2" aria-label={`Step ${dots.indexOf(step) + 1} of ${dots.length}: ${DOT_LABEL[step]}`}>
            {dots.map((d, i) => (
              <li key={d} aria-hidden="true" className={cx('h-1.5 rounded-full transition-all duration-300', i === dots.indexOf(step) ? 'w-6 [background:var(--irid)]' : i < dots.indexOf(step) ? 'w-1.5 bg-text-2' : 'w-1.5 bg-white/15')} />
            ))}
          </ol>
        )}
      </div>

      <div className={cx('grid gap-10', configuring && step !== 'file' ? 'lg:grid-cols-[1fr_300px] xl:gap-16' : '')}>
        <MirageStage stepKey={step}>
          {error && (
            <p role="alert" className="mb-6 max-w-[60ch] rounded-[14px] bg-danger/10 px-4 py-3 text-[14.5px] text-danger">
              {error}
            </p>
          )}
          {step === 'file' && <FileStep {...props} />}
          {step === 'platform' && <PlatformStep {...props} />}
          {step === 'method' && <MethodStep {...props} />}
          {step === 'look' && <LookStep {...props} />}
          {step === 'lock' && <LockStep {...props} />}
          {step === 'work' && <WorkStep cfg={cfg} onDone={onDone} onError={onError} />}
          {step === 'result' && result && <ResultStep cfg={cfg} result={result} onAgain={onExit} />}
        </MirageStage>
        {configuring && step !== 'file' && (
          <aside className="hidden lg:block">
            <div className="sticky top-10">
              <div className="relative mx-auto aspect-square w-[200px]">
                <MercuryAnchor className="absolute inset-0" shape={step === 'method' || step === 'lock' ? (method?.morph ?? 'drop') : 'drop'} scale={0.78} />
              </div>
              <div className="mt-6">
                <FileCard file={file} meta={meta} compact />
              </div>
            </div>
          </aside>
        )}
        {step === 'file' && (
          <div className="pointer-events-none absolute right-[8vw] top-[30vh] hidden aspect-square w-[300px] lg:block">
            <MercuryAnchor className="absolute inset-0" shape="drop" scale={0.8} />
          </div>
        )}
      </div>
    </main>
  )
}
