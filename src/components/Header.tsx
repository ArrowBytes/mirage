import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ensure, isMuted, onMuteChange, setMuted } from '../sound'

export function Header({ onHome, right }: { onHome: () => void; right?: React.ReactNode }) {
  const [muted, setM] = useState(isMuted())
  useEffect(() => {
    const off = onMuteChange(setM)
    return () => {
      off()
    }
  }, [])
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-[1560px] items-center justify-between px-5 pt-2 sm:px-10 lg:px-16 sm:pt-8">
      <button onClick={onHome} className="group -ml-1 flex min-h-11 items-center gap-2.5 rounded-xl px-1" aria-label="Mirage, home">
        <Logo />
        <span className="display chrome-text text-[19px] font-semibold tracking-[-0.01em]">Mirage</span>
      </button>
      <div className="flex items-center gap-1">
        {right}
        <button
          onClick={() => {
            setMuted(!muted)
            if (muted) void ensure()
          }}
          className="btn btn-ghost px-3"
          aria-pressed={!muted}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          {muted ? <VolumeX size={18} strokeWidth={1.6} /> : <Volume2 size={18} strokeWidth={1.6} />}
        </button>
      </div>
    </header>
  )
}

/** The mark: a droplet with a horizon line through it (a mirage on the road). */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg-chrome" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#fbfcfe" />
          <stop offset=".38" stopColor="#9a9ea8" />
          <stop offset=".52" stopColor="#3a3c44" />
          <stop offset=".6" stopColor="#e6e8ee" />
          <stop offset="1" stopColor="#70747e" />
        </linearGradient>
      </defs>
      <path d="M16 2.5c5.6 6.3 9.5 11.6 9.5 16.4a9.5 9.5 0 0 1-19 0C6.5 14.1 10.4 8.8 16 2.5z" fill="url(#lg-chrome)" />
      <path d="M6.9 19.6h18.2" stroke="#0d0d10" strokeWidth="1.6" />
    </svg>
  )
}
