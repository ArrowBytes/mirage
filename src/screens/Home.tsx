import { useRef, useState } from 'react'
import { MercuryAnchor } from '../mercury/Anchor'
import { mercury } from '../mercury/store'
import { ensure, play } from '../sound'
import { MetalButton } from '../components/ui'
import { CryptoFacts } from '../components/CryptoFacts'

export function Home({ onFile, onReceive }: { onFile: (f: File) => void; onReceive: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const zone = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)

  const take = (f: File | undefined) => {
    if (!f) return
    void ensure().then(() => play('swallow'))
    mercury.pulse()
    onFile(f)
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-60px)] w-full max-w-[1560px] flex-col gap-4 px-5 pb-4 pt-3 sm:px-10 sm:pt-8 lg:grid lg:min-h-[calc(100dvh-120px)] lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-6 lg:px-16 lg:pb-16 lg:pt-0">
      <section className="order-1 max-w-[640px] shrink-0 lg:-mt-16">
        <h1 className="display text-[clamp(34px,9.4vw,44px)] lg:text-[clamp(40px,5.6vw,104px)] font-semibold">
          <span className="chrome-text block whitespace-nowrap">Send a file</span>
          <span className="block whitespace-nowrap text-text">in disguise.</span>
        </h1>
        <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed text-text-2 [@media(max-height:600px)]:hidden lg:mt-7 lg:max-w-[32ch] lg:text-[clamp(17px,1.25vw,21px)]">
          <span className="lg:hidden">Turn any file into an ordinary photo or song, locked with a password only you two know.</span>
          <span className="hidden lg:inline">Turn any file into an ordinary-looking photo, song or document, locked with a password only you two know. Your friend unlocks it here.</span>
        </p>
        <div className="mt-10 hidden items-center gap-4 lg:flex">
          <span className="text-[14px] text-text-2">Got something from a friend?</span>
          <MetalButton onClick={onReceive}>Unlock it</MetalButton>
        </div>
        <CryptoFacts className="mt-10 hidden max-w-[520px] lg:flex" />
      </section>

      <section className="order-2 flex min-h-0 flex-1 flex-col items-center lg:items-end">
        <div
          ref={zone}
          role="button"
          tabIndex={0}
          aria-label="Drop anything to lock it, or press Enter to choose a file"
          onClick={() => input.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              input.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            if (!over) {
              setOver(true)
              mercury.set({ irid: 0.6 })
            }
          }}
          onDragLeave={() => {
            setOver(false)
            mercury.set({ irid: 0 })
          }}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            take(e.dataTransfer.files[0])
          }}
          onPointerMove={(e) => {
            const b = zone.current!.getBoundingClientRect()
            setCursor({ x: e.clientX - b.left, y: e.clientY - b.top })
          }}
          onPointerLeave={() => setCursor(null)}
          className={`panel group relative flex min-h-[150px] w-full max-w-[480px] flex-1 cursor-none flex-col items-center justify-end overflow-hidden rounded-[24px] p-4 transition-shadow duration-300 sm:p-10 lg:aspect-square lg:flex-none lg:rounded-[28px] ${over ? 'shadow-[0_0_0_1px_rgba(90,216,255,.35),0_30px_80px_-30px_rgba(90,216,255,.35)]' : ''}`}
        >
          <div className="well absolute left-1/2 top-[42%] aspect-square h-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full lg:top-[44%] lg:h-auto lg:w-[64%]" />
          <MercuryAnchor className="absolute left-1/2 top-[42%] aspect-square h-[58%] -translate-x-1/2 -translate-y-1/2 lg:top-[44%] lg:h-auto lg:w-[64%]" shape="drop" scale={over ? 0.86 : 0.74} irid={over ? 0.6 : 0} />
          <p className="relative text-center text-[17px] font-semibold sm:text-[19px] tracking-[-0.005em]">{over ? 'Let go to lock it' : 'Drop anything to lock it'}</p>
          <p className="relative mt-0.5 text-center text-[13.5px] text-text-2 sm:mt-1 sm:text-[14px]"><span className="lg:hidden">or tap to choose a file</span><span className="hidden lg:inline">or click to choose a file</span></p>
          {cursor && (
            <span aria-hidden="true" className="pointer-events-none absolute z-40 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70 mix-blend-difference shadow-[0_0_0_1px_rgba(0,0,0,.4)]" style={{ left: cursor.x, top: cursor.y }} />
          )}
          <input ref={input} type="file" className="hidden" onChange={(e) => take(e.target.files?.[0])} aria-hidden="true" tabIndex={-1} />
        </div>
        <p className="mt-2.5 flex max-w-[480px] items-center gap-2 self-center text-[12.5px] text-text-2 sm:mt-5 sm:text-[13.5px] lg:self-end">
          <span className="inline-block h-1.5 w-1.5 rounded-full [background:var(--irid)]" aria-hidden="true" />
          <span className="sm:hidden">Everything stays on your device.</span>
          <span className="hidden sm:inline">Everything happens on your device. Nothing is uploaded.</span>
        </p>
        <div className="mt-2 flex items-center gap-4 lg:hidden">
          <span className="text-[14px] text-text-2">Got something?</span>
          <MetalButton onClick={onReceive}>Unlock it</MetalButton>
        </div>
        <CryptoFacts className="mt-3 w-full max-w-[480px] lg:hidden" />
      </section>
    </main>
  )
}
