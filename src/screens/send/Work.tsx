import { FastForward } from 'lucide-react'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import VaultAnimation from '../../components/VaultAnimation'
import { MetalButton, Progress } from '../../components/ui'
import { MercuryAnchor } from '../../mercury/Anchor'
import { mercury } from '../../mercury/store'
import { byId } from '../../methods/registry'
import { play } from '../../sound'
import { isMirageError } from '../../lib/errors'
import { type JobResult, type Phase, runJob, type SendConfig } from './job'

const PHASE_LABEL: Record<Phase, string> = {
  kdf: 'Strengthening the password',
  encrypt: 'Encrypting on your device',
  encode: 'Building the disguise',
}

export function WorkStep({ cfg, onDone, onError }: { cfg: SendConfig; onDone: (r: JobResult) => void; onError: (msg: string) => void }) {
  const [phase, setPhase] = useState<Phase>('encrypt')
  const [prog, setProg] = useState(0)
  const [result, setResult] = useState<JobResult | null>(null)
  const [sample, setSample] = useState<Uint8Array | undefined>()
  const [animDone, setAnimDone] = useState(false)
  const [skip, setSkip] = useState(false)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const started = useRef(false)
  const method = byId(cfg.mode === 'secure' ? cfg.methodId : cfg.methodId)
  const shape = cfg.keyStyle === 'carrier' || cfg.mode === 'transform' ? (method?.morph ?? 'drop') : 'cube'

  useEffect(() => {
    if (started.current) return
    started.current = true
    play('swell')
    const total = (p: Phase, f: number) => {
      setPhase(p)
      const w = cfg.mode === 'transform' ? { kdf: 0, encrypt: 0.4, encode: 0.6 } : { kdf: 0, encrypt: 1, encode: 1 }
      setProg(p === 'kdf' ? 0.02 : p === 'encrypt' ? f * w.encrypt : w.encrypt + f * (1 - w.encrypt))
    }
    runJob(cfg, total)
      .then(async (r) => {
        setProg(1)
        mercury.set({ progress: 1 })
        const v = r.pieces.find((p) => p.blob)?.blob
        if (v) setSample(new Uint8Array(await v.slice(0, 192).arrayBuffer()))
        setResult(r)
      })
      .catch((e) => onError(isMirageError(e) ? e.message : 'Something went wrong while locking. Try again.'))
  }, [cfg, onError])

  useEffect(() => {
    if (result && animDone) {
      play('chime')
      const t = setTimeout(() => onDone(result), 300)
      return () => clearTimeout(t)
    }
  }, [result, animDone, onDone])

  const finish = useCallback(() => setAnimDone(true), [])
  const Anim = result?.animMethod?.Animation
  return (
    <div className="grid items-center gap-4 sm:gap-10 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <h2 className="text-[clamp(26px,3.2vw,48px)] font-semibold leading-tight tracking-[-0.02em]">{result ? 'Locked.' : 'Locking…'}</h2>
        <p className="mt-1.5 text-[14px] text-text-2 sm:mt-2 sm:text-[15px]" aria-live="polite">
          {result ? (result.animMethod ? `${cfg.mode === 'transform' ? 'Your file' : 'Your key'}, as ${result.animMethod.noun}.` : 'Sealed with your key.') : PHASE_LABEL[phase]}
        </p>
        <div className={`relative mx-auto mt-3 aspect-square w-[min(19vh,140px)] sm:mx-0 sm:mt-8 sm:w-full sm:max-w-[320px] ${result ? 'hidden sm:block' : ''}`}>
          <MercuryAnchor className="absolute inset-0" shape={shape} scale={0.9} irid={0.35 + prog * 0.5} progress={prog} />
        </div>
        <div className="mt-3 max-w-[360px] sm:mt-8">
          <Progress value={prog} label="Locking progress" />
        </div>
      </div>
      <div className="min-h-[120px] sm:min-h-[200px]">
        <Suspense fallback={null}>
          {result && Anim ? (
            <Anim progress={prog} output={result.animOutput} direction="lock" reducedMotion={reduced} skip={skip} onDone={finish} />
          ) : (
            <VaultAnimation progress={prog} output={null} direction="lock" reducedMotion={reduced} skip={skip} onDone={finish} sample={sample} />
          )}
        </Suspense>
        {!animDone && (
          <div className="mt-3 sm:mt-6">
            <MetalButton onClick={() => setSkip(true)} aria-label="Skip animation">
              <FastForward size={16} strokeWidth={1.6} /> Skip animation
            </MetalButton>
          </div>
        )}
      </div>
    </div>
  )
}
