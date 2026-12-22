import { Dices, Eye, EyeOff, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { FileCard } from '../../components/FileCard'
import { ChromeButton, CompatBadge, cx, MetalButton, Segmented, Sheet, Switch, WhatsThis } from '../../components/ui'
import { PLATFORM_ORDER, PLATFORMS } from '../../data/platforms'
import { BIG, keyChannel, type Mode, platformWarnings, recommendKeyCarrier, recommendMode, recommendTransform, vaultChannel, worstCompat } from '../../data/recommend'
import { formatBytes } from '../../lib/bytes'
import { generatePassphrase, loadStrength, type Strength } from '../../lib/passphrase'
import { MethodIcon } from '../../methods/icons'
import { byId, keyCarriers, METHODS, transforms } from '../../methods/registry'
import type { KeyCarrierCodec, MethodDef, PlatformId } from '../../methods/types'
import { play } from '../../sound'
import type { KeyStyle, SendConfig } from './job'

export type Draft = Omit<SendConfig, 'file' | 'meta'>
type StepProps = { cfg: SendConfig; set: (p: Partial<SendConfig>) => void; next: () => void }

function StepHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4 sm:mb-8">
      <h2 className="text-[clamp(24px,3.2vw,48px)] font-semibold leading-tight tracking-[-0.02em]">{title}</h2>
      {sub && <p className="mt-1.5 max-w-[60ch] text-[14.5px] text-text-2 sm:mt-2 sm:text-[clamp(15.5px,1.1vw,18px)]">{sub}</p>}
    </div>
  )
}

/* ---------------------------------------------------------------- File */

export function FileStep({ cfg, next }: StepProps) {
  const mobileBig = /iPhone|iPad|Android/i.test(navigator.userAgent) && cfg.meta.size > 500 * 1024 * 1024
  return (
    <div>
      <StepHead title="Got it." sub="This stays on your device. Next, tell Mirage how you’ll send it." />
      <div className="max-w-[520px]">
        <FileCard file={cfg.file} meta={cfg.meta} />
      </div>
      {mobileBig && <p className="mt-4 max-w-[52ch] text-[14px] text-amber">This is over 500 MB. Phones can run out of memory with files this big; a computer is safer.</p>}
      <div className="mt-6 sm:mt-10">
        <ChromeButton onClick={next} autoFocus>
          Continue
        </ChromeButton>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Platform */

export function PlatformStep({ cfg, set, next }: StepProps) {
  const sel = cfg.platforms
  const toggle = (p: PlatformId) => {
    play('select')
    if (sel.includes(p)) set({ platforms: sel.filter((x) => x !== p) })
    else set({ platforms: sel.length >= 2 ? [sel[1], p] : [...sel, p] })
  }
  return (
    <div>
      <StepHead title="How will you send it?" sub="Pick one app, or two: one for the locked file and one for the key. Two apps is safer." />
      <div className="grid max-w-[1100px] grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-4" role="group" aria-label="Apps">
        {PLATFORM_ORDER.map((id) => {
          const i = sel.indexOf(id)
          const on = i >= 0
          return (
            <button
              key={id}
              onClick={() => toggle(id)}
              aria-pressed={on}
              className={cx(
                'relative flex min-h-[60px] flex-col items-start justify-center rounded-[16px] px-3 py-2.5 text-left sm:min-h-[72px] sm:rounded-[18px] sm:px-4 sm:py-3 transition-[box-shadow,transform] active:translate-y-px',
                on ? 'panel-raised shadow-[0_0_0_1px_rgba(255,255,255,.16)]' : 'well hover:shadow-[inset_0_2px_4px_rgba(0,0,0,.7),0_0_0_1px_rgba(255,255,255,.06)]',
              )}
            >
              <span className="text-[14.5px] font-semibold sm:text-[15.5px]">{PLATFORMS[id].name}</span>
              <span className="mt-0.5 text-[11.5px] text-text-2 sm:text-[12.5px]">{on ? (sel.length === 2 ? (i === 0 ? 'Locked file' : 'Key') : 'Everything') : '\u00a0'}</span>
              {on && <span className="irid-line absolute inset-x-4 bottom-0 opacity-70" />}
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-[13px] text-text-2 sm:mt-4" aria-live="polite">
        {sel.length === 2 ? `Locked file on ${PLATFORMS[sel[0]].name}, key on ${PLATFORMS[sel[1]].name}.` : sel.length === 1 ? 'Add a second app for the key if you can.' : '\u00a0'}
      </p>
      <div className="mt-5 sm:mt-8">
        <ChromeButton onClick={next} disabled={!sel.length}>
          Continue
        </ChromeButton>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Mode */

export function ModeStep({ cfg, set, next }: StepProps) {
  const rec = recommendMode(cfg.meta, cfg.platforms)
  const tooBigForTransform = cfg.meta.size > 25 * 1024 * 1024
  const hasTransforms = transforms().length > 0
  const cards: { mode: Mode; title: string; line: string; disabled?: string }[] = [
    { mode: 'secure', title: 'Send securely', line: 'A locked file, plus a key in a fun form. Any size, full quality.' },
    {
      mode: 'transform',
      title: 'Transform it',
      line: 'The whole file becomes something else: a photo, a song, chess games, invisible text.',
      disabled: !hasTransforms ? 'Coming soon.' : tooBigForTransform ? 'Too big to transform. Use Send securely.' : undefined,
    },
  ]
  return (
    <div>
      <StepHead title="Lock it, or disguise all of it?" />
      <div className="grid max-w-[1200px] gap-3 sm:grid-cols-2 sm:gap-4">
        {cards.map((c) => {
          const on = cfg.mode === c.mode
          return (
            <button
              key={c.mode}
              disabled={!!c.disabled}
              onClick={() => {
                play('select')
                set({ mode: c.mode, methodId: '' })
              }}
              aria-pressed={on}
              className={cx(
                'group relative flex flex-col overflow-hidden rounded-[20px] p-4 pr-28 text-left sm:min-h-[230px] sm:rounded-[24px] sm:p-6 transition-shadow disabled:cursor-not-allowed disabled:opacity-50',
                on ? 'panel-raised shadow-[0_0_0_1px_rgba(255,255,255,.16)]' : 'panel',
              )}
            >
              <ModePreview mode={c.mode} active={on} />
              <span className="mt-auto text-[18px] font-semibold sm:text-[20px]">{c.title}</span>
              <span className="mt-1.5 max-w-[34ch] text-[14.5px] leading-snug text-text-2">{c.disabled ?? c.line}</span>
              {rec.mode === c.mode && !c.disabled && (
                <span className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[12px] sm:right-5 sm:top-5 font-medium text-text shadow-[inset_0_0_0_1px_rgba(255,255,255,.14)]">
                  Recommended
                </span>
              )}
              {on && <span className="irid-line absolute inset-x-4 bottom-0 sm:inset-x-6" />}
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-[13px] text-text-2 sm:mt-4 sm:text-[13.5px]">{rec.reason}</p>
      <div className="mt-5 sm:mt-8">
        <ChromeButton onClick={next}>Continue</ChromeButton>
      </div>
    </div>
  )
}

/** Tiny looping preview: a file splitting into file + key, or a file becoming a picture. */
function ModePreview({ mode, active }: { mode: Mode; active: boolean }) {
  return (
    <svg viewBox="0 0 160 70" className={cx('mb-5 hidden h-[70px] w-[160px] transition-opacity sm:block', active ? 'opacity-100' : 'opacity-60')} aria-hidden="true">
      <defs>
        <linearGradient id={`mp-${mode}`} x1="0" x2="1">
          <stop offset="0" stopColor="#ff5ac8" />
          <stop offset=".5" stopColor="#ffb35a" />
          <stop offset="1" stopColor="#5ad8ff" />
        </linearGradient>
      </defs>
      {mode === 'secure' ? (
        <g fill="none" stroke="#c9ccd4" strokeWidth="1.4">
          <rect x="8" y="14" width="34" height="42" rx="6">
            <animate attributeName="x" values="8;8;28;8" dur="4s" repeatCount="indefinite" />
          </rect>
          <rect x="62" y="14" width="34" height="42" rx="6" stroke={`url(#mp-${mode})`}>
            <animate attributeName="opacity" values="0;1;1;0" dur="4s" repeatCount="indefinite" />
          </rect>
          <g>
            <circle cx="128" cy="35" r="8" />
            <path d="M136 35h16M146 35v6" />
            <animate attributeName="opacity" values="0;0;1;0" dur="4s" repeatCount="indefinite" />
          </g>
        </g>
      ) : (
        <g fill="none" stroke="#c9ccd4" strokeWidth="1.4">
          <rect x="8" y="14" width="34" height="42" rx="6">
            <animate attributeName="rx" values="6;21;6" dur="4s" repeatCount="indefinite" />
          </rect>
          <path d="M54 35h20" strokeDasharray="2 4" />
          <rect x="86" y="10" width="66" height="50" rx="7" stroke={`url(#mp-${mode})`} />
          <path d="M88 52l18-16 14 12 10-8 20 14" stroke="#9a9aa6">
            <animate attributeName="opacity" values=".2;1;.2" dur="4s" repeatCount="indefinite" />
          </path>
        </g>
      )}
    </svg>
  )
}

/* ---------------------------------------------------------------- Method */

export function useMethodChoice(cfg: SendConfig) {
  const vaultEstimate = cfg.meta.size + 300
  return useMemo(() => {
    if (cfg.mode === 'secure') {
      const r = recommendKeyCarrier(cfg.platforms)
      return { rec: r.method, reason: r.reason, alts: r.alternatives, pool: keyCarriers(), channel: keyChannel(cfg.platforms) }
    }
    const r = recommendTransform(cfg.meta, cfg.platforms, vaultEstimate)
    return { rec: r?.method ?? null, reason: r?.reason ?? '', alts: r?.alternatives ?? [], pool: transforms(), channel: vaultChannel(cfg.platforms) }
  }, [cfg.mode, cfg.platforms, cfg.meta, vaultEstimate])
}

export function MethodStep({ cfg, set, next }: StepProps) {
  const { rec, reason, alts, pool, channel } = useMethodChoice(cfg)
  const [gallery, setGallery] = useState(false)
  const chosen = byId(cfg.methodId) ?? rec
  useEffect(() => {
    if (!cfg.methodId && rec) set({ methodId: rec.id })
  }, [cfg.methodId, rec, set])
  const warnings = platformWarnings(cfg.meta.size, cfg.platforms)
  if (!chosen) {
    return (
      <div>
        <StepHead title="Nothing fits this one." sub="No transform can hold this file on the app you picked. Send it securely instead." />
        <MetalButton onClick={() => set({ mode: 'secure', methodId: '' })}>Send securely instead</MetalButton>
      </div>
    )
  }
  const others = [rec, ...alts].filter((m): m is MethodDef => !!m && m.id !== chosen.id).slice(0, 2)
  return (
    <div>
      <StepHead title={cfg.mode === 'secure' ? 'How should the key look?' : 'What should it become?'} />
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.35fr_1fr]">
        <MethodHero m={chosen} reason={chosen.id === rec?.id ? reason : undefined} cfg={cfg} channel={channel} />
        <div className="flex flex-col gap-2 sm:gap-3">
          {others.map((m) => (
            <button key={m.id} onClick={() => (play('select'), set({ methodId: m.id }))} className="panel flex items-center gap-3 rounded-[16px] px-3 py-1.5 text-left sm:gap-4 sm:rounded-[20px] sm:p-4 hover:shadow-[0_0_0_1px_rgba(255,255,255,.1)]">
              <span className="well grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-text-2 sm:h-12 sm:w-12 sm:rounded-[14px]">
                <MethodIcon id={m.id} />
              </span>
              <span className="min-w-0">
                <span className="block text-[15.5px] font-semibold">{m.name}</span>
                <span className="hidden text-[13px] leading-snug text-text-2 sm:block">{m.tagline}</span>
              </span>
            </button>
          ))}
          <button onClick={() => setGallery(true)} className="btn btn-ghost -my-1 justify-start sm:my-0">
            See all methods
          </button>
        </div>
      </div>
      {warnings.map((w) => (
        <p key={w} className="mt-4 max-w-[60ch] text-[14px] text-amber">
          {w}
        </p>
      ))}
      <div className="mt-5 sm:mt-8">
        <ChromeButton onClick={next}>Use {/^[A-Z]{2}/.test(chosen.name) ? chosen.name : chosen.name[0].toLowerCase() + chosen.name.slice(1)}</ChromeButton>
      </div>
      <Gallery open={gallery} onOpenChange={setGallery} pool={pool} cfg={cfg} onPick={(id) => (set({ methodId: id }), setGallery(false))} />
    </div>
  )
}

function estimateLine(m: MethodDef, size: number): string | null {
  if (m.kind === 'key-carrier') return null
  const e = m.estimate?.(size + 300)
  if (!e) return null
  return `About ${formatBytes(e.outputBytes)} · ${e.seconds < 2 ? 'a second or two' : `~${Math.ceil(e.seconds)} s`}`
}

/** A real encoding of a throwaway random key, so people see what they'll send. */
function KeySample({ m }: { m: MethodDef }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setText(null)
    Promise.all([m.loadCodec(), import('../../crypto/keypacket')]).then(async ([c, kp]) => {
      const key = crypto.getRandomValues(new Uint8Array(32))
      const out = await (c as KeyCarrierCodec).encode(kp.makePacket(key))
      if (live) setText(out.text ?? null)
    })
    return () => {
      live = false
    }
  }, [m])
  if (!text) return <div className="mt-3 h-[40px] sm:mt-5 sm:h-[52px]" aria-hidden="true" />
  return (
    <figure className="mt-3 sm:mt-5">
      <figcaption className="sr-only sm:not-sr-only sm:mb-1.5 sm:block sm:text-[12px] sm:text-text-3">Looks like this (example, not your key)</figcaption>
      <p className={cx('well truncate rounded-[12px] px-3 py-2 sm:line-clamp-2 sm:whitespace-normal sm:px-3.5 sm:py-2.5 leading-relaxed text-text-2 [overflow-wrap:anywhere]', m.id === 'emoji' || m.id === 'iching' ? 'text-[18px] tracking-[0.06em]' : m.id === 'words' || m.id === 'cards' ? 'text-[14px]' : 'mono text-[12.5px]')} aria-hidden="true">
        {text}
      </p>
    </figure>
  )
}

function MethodHero({ m, reason, cfg, channel }: { m: MethodDef; reason?: string; cfg: SendConfig; channel: PlatformId }) {
  const est = estimateLine(m, cfg.meta.size)
  return (
    <div className="panel-raised relative flex flex-col overflow-hidden rounded-[20px] p-4 sm:rounded-[24px] sm:p-6">
      <div className="flex items-start gap-3 sm:gap-4">
        <span className="well grid h-11 w-11 shrink-0 place-items-center rounded-[14px] sm:h-14 sm:w-14 sm:rounded-[16px]">
          <MethodIcon id={m.id} width={26} height={26} />
        </span>
        <div>
          <p className="text-[19px] font-semibold leading-tight sm:text-[22px]">{m.name}</p>
          <p className="mt-0.5 max-w-[40ch] text-[13.5px] leading-snug text-text-2 sm:mt-1 sm:text-[14.5px]">{m.tagline}</p>
        </div>
      </div>
      {reason && (
        <p className="mt-3 text-[13.5px] leading-snug sm:mt-5 sm:text-[14px]">
          <span className="irid-text font-semibold">Why this one: </span>
          <span className="text-text">{reason}</span>
        </p>
      )}
      {est && <p className="mono mt-3 text-[12.5px] text-text-2">{est}</p>}
      {m.kind === 'key-carrier' && m.id !== 'qr' && <KeySample m={m} />}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-3 sm:pt-5">
        {cfg.platforms.map((p) => (
          <CompatBadge key={p} platform={PLATFORMS[p].name} compat={m.compat[p]} />
        ))}
      </div>
      <p className="sr-only">Will be sent on {PLATFORMS[channel].name}.</p>
    </div>
  )
}

function Gallery({ open, onOpenChange, pool, cfg, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; pool: MethodDef[]; cfg: SendConfig; onPick: (id: string) => void }) {
  const [filter, setFilter] = useState<PlatformId | 'all'>('all')
  const list = pool.filter((m) => filter === 'all' || m.compat[filter].level !== 'breaks')
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={cfg.mode === 'secure' ? 'All key forms' : 'All transforms'}>
      <div className="mb-5">
        <Segmented<PlatformId | 'all'>
          label="Filter by app"
          value={filter}
          onChange={setFilter}
          options={[{ value: 'all', label: 'All' }, ...PLATFORM_ORDER.map((p) => ({ value: p, label: `Works on ${PLATFORMS[p].name.split(' ')[0]}` }))]}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((m) => {
          const cap = m.maxVault && cfg.meta.size + 300 > m.maxVault ? `Too big: holds up to ${formatBytes(m.maxVault)}.` : m.accepts && !m.accepts(cfg.meta).ok ? m.accepts(cfg.meta).reason : null
          const worst = worstCompat(m, cfg.platforms)
          return (
            <button
              key={m.id}
              disabled={!!cap}
              onClick={() => onPick(m.id)}
              className="panel group flex min-h-[150px] flex-col rounded-[20px] p-5 text-left transition-shadow hover:shadow-[0_0_0_1px_rgba(255,255,255,.12)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className="well grid h-11 w-11 place-items-center rounded-[13px] text-text-2 transition-colors group-hover:text-text">
                <MethodIcon id={m.id} className="transition-transform duration-500 group-hover:rotate-[8deg]" />
              </span>
              <span className="mt-4 text-[16px] font-semibold">{m.name}</span>
              <span className="mt-1 text-[13px] leading-snug text-text-2">{cap ?? m.tagline}</span>
              {!cap && worst !== 'ok' && <span className="mt-2 text-[12px] text-amber">{worst === 'breaks' ? 'Won’t survive one of your apps' : 'Send as a document'}</span>}
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

/* ---------------------------------------------------------------- Lock */

const COVER_COPY = {
  image: { label: 'Cover photo', choose: 'Choose a photo', accept: 'image/*', none: 'No photo chosen: Mirage will make a desert-at-dusk picture.' },
  audio: { label: 'Music', choose: 'Choose a song', accept: 'audio/*', none: 'No song chosen: Mirage will make a calm ambient track.' },
}

function CoverPicker({ kind, cfg, set }: { kind: 'image' | 'audio' | 'text'; cfg: SendConfig; set: StepProps['set'] }) {
  if (kind === 'text') {
    return (
      <label className="block">
        <span className="mb-1.5 block text-[13px] text-text-2 sm:mb-3">The message people will see</span>
        <input
          value={cfg.coverText ?? ''}
          onChange={(e) => set({ coverText: e.target.value })}
          maxLength={200}
          placeholder="Sounds good, see you then."
          className="well min-h-12 w-full px-4 text-[15px] outline-none"
        />
      </label>
    )
  }
  const c = COVER_COPY[kind]
  return (
    <div>
      <p className="mb-1.5 text-[13px] text-text-2 sm:mb-3">{c.label}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="btn btn-metal min-h-11 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-irid-3">
          {cfg.cover ? 'Choose another' : c.choose}
          <input type="file" accept={c.accept} className="sr-only" onChange={(e) => set({ cover: e.target.files?.[0] })} />
        </label>
        {cfg.cover ? (
          <>
            <span className="min-w-0 truncate text-[14px]">{cfg.cover.name}</span>
            <button className="btn btn-ghost min-h-11" onClick={() => set({ cover: undefined })}>
              Use a generated one
            </button>
          </>
        ) : (
          <span className="text-[13px] leading-snug text-text-2 sm:text-[14px]">{c.none}</span>
        )}
      </div>
    </div>
  )
}

export function LockStep({ cfg, set, next }: StepProps) {
  const [show, setShow] = useState(false)
  const [strength, setStrength] = useState<Strength | null>(null)
  const [noteOn, setNoteOn] = useState(!!cfg.note)
  const chosen = byId(cfg.methodId)
  useEffect(() => {
    if (cfg.keyStyle !== 'password' || !cfg.password) return setStrength(null)
    let live = true
    loadStrength().then((fn) => live && setStrength(fn(cfg.password)))
    return () => {
      live = false
    }
  }, [cfg.keyStyle, cfg.password])

  const funLabel = cfg.mode === 'secure' ? `Hide the key as ${chosen?.noun ?? 'a fun form'}` : 'Hide the key in a fun form'
  const carrierOptions = keyCarriers()
  const okToGo = cfg.keyStyle !== 'password' || cfg.password.length >= 8
  return (
    <div>
      <StepHead title="Choose the lock." />
      <div className="max-w-[960px] space-y-4 sm:space-y-8">
        {cfg.mode === 'transform' && chosen?.cover && <CoverPicker kind={chosen.cover} cfg={cfg} set={set} />}
        <div>
          <Segmented<KeyStyle>
            label="Key style"
            value={cfg.keyStyle}
            onChange={(v) => set({ keyStyle: v })}
            options={[
              { value: 'carrier', label: 'Fun form' },
              { value: 'password', label: 'Password' },
              { value: 'link', label: 'Link' },
            ]}
          />
          <p className="mt-2 text-[13.5px] leading-snug text-text-2 sm:mt-3 sm:text-[14px]">
            {cfg.keyStyle === 'carrier'
              ? `${funLabel}. Your friend needs both pieces.`
              : cfg.keyStyle === 'password'
                ? 'Your friend types the password to open it. Tell them in person or another app.'
                : 'The key goes in a link. Opening it fills in the key; the part after # never leaves the device.'}{' '}
            <WhatsThis term="Why two pieces?">
              The locked file is useless without its key. If you send them on two different apps, someone who sees one chat still can’t open it.
            </WhatsThis>
          </p>
        </div>

        {cfg.keyStyle === 'carrier' && cfg.mode === 'transform' && (
          <div>
            <p className="mb-1.5 text-[13px] text-text-2 sm:mb-3">Key form</p>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {carrierOptions.map((m) => (
                <button key={m.id} onClick={() => (play('select'), set({ lockCarrierId: m.id }))} aria-pressed={cfg.lockCarrierId === m.id} className={cx('btn min-h-11 shrink-0', cfg.lockCarrierId === m.id ? 'btn-metal shadow-[0_0_0_1px_rgba(255,255,255,.18)]' : 'btn-ghost')}>
                  <MethodIcon id={m.id} width={18} height={18} /> {m.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {cfg.keyStyle === 'password' && (
          <div>
            <label htmlFor="pw" className="mb-3 block text-[13px] text-text-2">
              Password
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="well flex min-w-0 flex-[1_1_100%] items-center gap-2 pl-4 pr-1 sm:flex-1">
                <Lock size={16} className="shrink-0 text-text-3" aria-hidden="true" />
                <input
                  id="pw"
                  type={show ? 'text' : 'password'}
                  value={cfg.password}
                  onChange={(e) => set({ password: e.target.value })}
                  autoComplete="new-password"
                  spellCheck={false}
                  className="mono h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
                  placeholder="At least 8 characters"
                  aria-describedby="pw-strength"
                />
                <button className="btn btn-ghost px-3" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <MetalButton
                onClick={async () => {
                  set({ password: await generatePassphrase(5) })
                  setShow(true)
                }}
              >
                <Dices size={17} strokeWidth={1.6} /> Make one for me
              </MetalButton>
            </div>
            <div id="pw-strength" className="mt-3 flex items-center gap-3" aria-live="polite">
              <div className="flex gap-1" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={cx('h-1 w-8 rounded-full', strength && strength.score > i ? (strength.score >= 3 ? '[background:var(--irid)]' : 'bg-amber') : 'bg-white/10')} />
                ))}
              </div>
              <span className="text-[13px] text-text-2">{strength ? `${strength.label}${strength.hint ? `. ${strength.hint}` : ''}` : cfg.password ? '' : 'Five random words make a strong password.'}</span>
            </div>
          </div>
        )}

        <div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <Switch checked={noteOn} onChange={(v) => (setNoteOn(v), !v && set({ note: '' }))} label="Add a note for your friend" />
            <span className="text-[14.5px]">Add a note for your friend</span>
          </label>
          {noteOn && (
            <textarea
              value={cfg.note}
              onChange={(e) => set({ note: e.target.value.slice(0, 280) })}
              rows={3}
              placeholder="They’ll see this after unlocking."
              className="well mt-3 w-full resize-none p-4 text-[15px] outline-none"
              aria-label="Note for your friend"
            />
          )}
        </div>
      </div>
      <div className="mt-10">
        <ChromeButton onClick={next} disabled={!okToGo}>
          Lock it
        </ChromeButton>
      </div>
    </div>
  )
}

export function needsBig(size: number) {
  return size > BIG
}
export { METHODS }
