import { Check, CircleAlert, Download, KeyRound, Lock, Loader2, X } from 'lucide-react'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { MirageStage } from '../../components/MirageStage'
import { ChromeButton, cx, MetalButton, Progress } from '../../components/ui'
import type { StoredMeta } from '../../crypto/vault'
import { formatBytes } from '../../lib/bytes'
import { categorize } from '../../lib/filetype'
import { isMirageError } from '../../lib/errors'
import { saveBlob } from '../../lib/save'
import { MercuryAnchor } from '../../mercury/Anchor'
import { mercury } from '../../mercury/store'
import { MethodIcon } from '../../methods/icons'
import { keyCarriers } from '../../methods/registry'
import type { MethodDef } from '../../methods/types'
import { ensure, play } from '../../sound'
import { progressProxy, unwrap, worker } from '../../workers/client'
import { type Detected, detect, joinParts, toInput } from './detect'
import { Preview } from './Preview'

interface Item {
  id: number
  d: Detected | null // null while detecting
  label: string
}

let nextId = 1

export function Receive({ initialKey, onExit }: { initialKey: Uint8Array | null; onExit: () => void }) {
  const [items, setItems] = useState<Item[]>(() => (initialKey ? [{ id: nextId++, label: 'Key link', d: { kind: 'key', key: initialKey, method: null, label: 'Key link' } }] : []))
  const [text, setText] = useState('')
  const [password, setPassword] = useState('')
  const [stage, setStage] = useState<'collect' | 'unlocking' | 'reveal'>('collect')
  const [prog, setProg] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [opened, setOpened] = useState<{ meta: StoredMeta; blob: Blob } | null>(null)
  const [over, setOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const partsRef = useRef<{ id: number; d: Detected }[]>([])

  const add = useCallback(async (inputs: (File | string)[]) => {
    void ensure()
    for (const x of inputs) {
      const id = nextId++
      const label = typeof x === 'string' ? 'Pasted text' : x.name
      setItems((it) => [...it, { id, label, d: null }])
      const input = typeof x === 'string' ? ({ kind: 'text', text: x } as const) : await toInput(x)
      let d = await detect(input)
      if (d.kind === 'part') {
        const part = d
        const same = partsRef.current.filter((p) => p.d.kind === 'part' && p.d.method.id === part.method.id)
        partsRef.current.push({ id, d: part })
        if (same.length) {
          const joined = await joinParts(part.method, [...same, { id, d: part }].map((p) => (p.d as Extract<Detected, { kind: 'part' }>).input))
          if (joined) {
            const drop = new Set(same.map((p) => p.id))
            partsRef.current = partsRef.current.filter((p) => !drop.has(p.id) && p.id !== id)
            setItems((it) => it.filter((i) => !drop.has(i.id)))
            d = joined
          }
        }
      }
      if (d.kind === 'vault' || d.kind === 'key' || d.kind === 'part') {
        play('swallow')
        mercury.pulse()
      } else play('error')
      setItems((it) => it.map((i) => (i.id === id ? { ...i, d } : i)))
    }
  }, [])

  // Paste anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea')) return
      const files = Array.from(e.clipboardData?.files ?? [])
      const t = e.clipboardData?.getData('text')
      if (files.length) void add(files)
      else if (t?.trim()) void add([t])
    }
    addEventListener('paste', onPaste)
    return () => removeEventListener('paste', onPaste)
  }, [add])

  const vault = items.find((i) => i.d?.kind === 'vault')?.d as Extract<Detected, { kind: 'vault' }> | undefined
  const keys = items.filter((i) => i.d?.kind === 'key').map((i) => i.d as Extract<Detected, { kind: 'key' }>)
  const typos = items.filter((i) => i.d?.kind === 'typo').map((i) => i.d as Extract<Detected, { kind: 'typo' }>)
  const needPassword = vault?.info.password
  const ready = !!vault && (needPassword ? password.length > 0 : keys.length > 0)

  const unlock = async () => {
    if (!vault) return
    setError(null)
    setStage('unlocking')
    setProg(0)
    play('swell')
    const tries = needPassword ? [{ password }] : keys.map((k) => ({ fileKey: k.key }))
    let lastErr: unknown
    for (const u of tries) {
      try {
        const r = await unwrap(worker().unlock(vault.blob, u, progressProxy(setProg)))
        setProg(1)
        setOpened(r)
        setTimeout(() => {
          play('chime')
          setStage('reveal')
        }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200)
        return
      } catch (e) {
        lastErr = e
        if (!isMirageError(e) || e.code !== 'wrong-key') break
      }
    }
    play('error')
    setStage('collect')
    setError(isMirageError(lastErr) ? (lastErr.code === 'wrong-key' && !needPassword ? 'That key doesn’t open this file. Check you have the key that came with it.' : lastErr.message) : 'Something went wrong while unlocking.')
  }

  const waitingPart = items.find((i) => i.d?.kind === 'part')
  const missing = !vault ? (waitingPart ? 'Got one half. Add the other half your friend sent.' : keys.length ? 'Got the key. Now add the locked file.' : null) : needPassword ? 'This file is locked with a password. Type it below.' : keys.length === 0 ? `Got the locked file. Now add the key: it was sent as ${vault.carrier?.noun ?? 'a key link'}.` : null

  return (
    <main className="mx-auto w-full max-w-[1560px] px-5 pb-6 pt-1 sm:px-10 sm:pb-20 sm:pt-10 lg:px-16">
      <MirageStage stepKey={stage}>
        {stage === 'collect' && (
          <div className="grid gap-4 sm:gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="text-[clamp(24px,3.6vw,52px)] font-semibold leading-tight tracking-[-0.02em]">Drop what you received.</h2>
              <p className="mt-1.5 max-w-[52ch] text-[14px] leading-snug text-text-2 sm:mt-2 sm:text-[15.5px]">Files, pictures or pasted text. Add everything your friend sent; Mirage works out what each piece is.</p>

              <div
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fileRef.current?.click())}
                onDragOver={(e) => (e.preventDefault(), setOver(true))}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setOver(false)
                  void add(Array.from(e.dataTransfer.files))
                }}
                aria-label="Drop files here, or press Enter to choose"
                className={cx('well mt-4 flex min-h-[92px] cursor-pointer flex-col items-center justify-center rounded-[20px] p-4 text-center sm:mt-8 sm:min-h-[150px] sm:rounded-[24px] sm:p-6 transition-shadow', over && 'shadow-[inset_0_2px_4px_rgba(0,0,0,.7),0_0_0_1px_rgba(90,216,255,.4)]')}
              >
                <p className="text-[16px] font-semibold"><span className="sm:hidden">Tap to choose files</span><span className="hidden sm:inline">Drop files here</span></p>
                <p className="mt-1 text-[13px] text-text-2 sm:text-[13.5px]"><span className="sm:hidden">the locked file, photo, song…</span><span className="hidden sm:inline">or tap to choose · you can also paste anywhere</span></p>
                <input ref={fileRef} type="file" multiple className="hidden" tabIndex={-1} onChange={(e) => void add(Array.from(e.target.files ?? []))} />
              </div>

              <form
                className="mt-3 flex items-stretch gap-2 sm:mt-4 sm:block"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (text.trim()) void add([text])
                  setText('')
                }}
              >
                <label htmlFor="paste" className="sr-only">
                  Paste text you received
                </label>
                <textarea id="paste" value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="…or paste text: the key, a key link, or a disguised message" className="well h-[64px] min-w-0 flex-1 resize-none rounded-[16px] px-3.5 py-2.5 text-[15px] outline-none sm:h-auto sm:w-full sm:rounded-[18px] sm:p-4" />
                <div className="shrink-0 self-center sm:mt-2">
                  <MetalButton type="submit" disabled={!text.trim()}>
                    Add text
                  </MetalButton>
                </div>
              </form>
            </div>

            <div>
              <div className="relative mx-auto hidden aspect-square w-[180px] sm:block">
                <MercuryAnchor className="absolute inset-0" shape={vault?.carrier?.morph ?? 'drop'} scale={0.75} irid={ready ? 0.7 : 0} />
              </div>
              <ul className="space-y-2 sm:mt-6 sm:space-y-3" aria-live="polite">
                {items.map((it) => (
                  <ItemRow key={it.id} item={it} onRemove={() => setItems((x) => x.filter((i) => i.id !== it.id))} />
                ))}
              </ul>
              {missing && <p className="mt-3 text-[14px] leading-snug sm:mt-5 sm:text-[15px]">{missing}</p>}
              {vault && !needPassword && keys.length === 0 && vault.carrier?.ReceiverInput && <CarrierInput method={vault.carrier} onSubmit={(t) => add([t])} typo={typos.find((t) => t.method.id === vault.carrier!.id)?.error} />}
              {typos.map((t, i) => (
                <TypoHint key={i} t={t} onFix={(s) => add([s])} />
              ))}
              {needPassword && (
                <div className="well mt-4 flex items-center gap-2 rounded-[16px] pl-4">
                  <Lock size={16} className="text-text-3" aria-hidden="true" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ready && unlock()} aria-label="Password" placeholder="Password" autoComplete="off" className="mono h-12 flex-1 bg-transparent text-[15px] outline-none" />
                </div>
              )}
              {error && (
                <p role="alert" className="mt-4 rounded-[14px] bg-danger/10 px-4 py-3 text-[14.5px] text-danger">
                  {error}
                </p>
              )}
              <div className="mt-4 flex gap-3 sm:mt-6">
                <ChromeButton onClick={unlock} disabled={!ready}>
                  <KeyRound size={17} strokeWidth={1.6} /> Unlock
                </ChromeButton>
                {!items.length && <MetalButton onClick={onExit}>Lock a file instead</MetalButton>}
              </div>
            </div>
          </div>
        )}

        {stage === 'unlocking' && (
          <div className="mx-auto flex max-w-[520px] flex-col items-center text-center">
            <div className="relative aspect-square w-[min(80vw,340px,44vh)]">
              <MercuryAnchor className="absolute inset-0" shape={prog >= 1 ? 'drop' : (vault?.carrier?.morph ?? 'cube')} scale={0.9} irid={0.4 + prog * 0.5} progress={prog} />
            </div>
            <h2 className="mt-6 text-[28px] font-semibold">{prog >= 1 ? 'Unlocked.' : 'Unlocking…'}</h2>
            <p className="mt-1 text-[14.5px] text-text-2">Decrypting on your device</p>
            <div className="mt-6 w-full max-w-[320px]">
              <Progress value={prog} label="Unlocking progress" />
            </div>
          </div>
        )}

        {stage === 'reveal' && opened && (
          <Reveal opened={opened} onAgain={onExit} />
        )}
      </MirageStage>
    </main>
  )
}

function ItemRow({ item, onRemove }: { item: Item; onRemove: () => void }) {
  const d = item.d
  const good = d?.kind === 'vault' || d?.kind === 'key' || d?.kind === 'part'
  const icon = !d ? <Loader2 size={18} className="animate-spin text-text-2" /> : good ? <Check size={18} className="text-ok" /> : <CircleAlert size={18} className={d.kind === 'typo' ? 'text-amber' : 'text-danger'} />
  const title = !d ? 'Looking…' : d.kind === 'vault' ? 'Locked file' : d.kind === 'key' ? d.label : d.kind === 'typo' ? `Key (${d.method.name.toLowerCase()}) with a mistake` : d.kind === 'part' ? `One of ${d.method.noun}` : 'Not recognised'
  const sub = !d ? item.label : d.kind === 'vault' ? `${d.label} · ${formatBytes(d.blob.size)}` : d.kind === 'key' ? 'Ready' : d.kind === 'typo' ? d.error.message : d.kind === 'part' ? 'Add the other one too.' : d.reason
  return (
    <li className="panel flex items-start gap-3 rounded-[16px] p-3 sm:rounded-[18px] sm:p-4">
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{title}</p>
        <p className="mt-0.5 break-words text-[13.5px] leading-snug text-text-2">{sub}</p>
      </div>
      <button onClick={onRemove} className="btn btn-ghost -mr-2 -mt-2 px-2.5" aria-label={`Remove ${item.label}`}>
        <X size={16} />
      </button>
    </li>
  )
}

function TypoHint({ t, onFix }: { t: Extract<Detected, { kind: 'typo' }>; onFix: (s: string) => void }) {
  if (!t.error.suggestion) return null
  return (
    <div className="mt-3 rounded-[16px] bg-amber/10 p-4 text-[14px]">
      <p>Mirage found a likely fix for {t.method.noun}.</p>
      <div className="mt-2">
        <MetalButton onClick={() => onFix(t.error.suggestion!)}>Use the fixed version</MetalButton>
      </div>
    </div>
  )
}

function CarrierInput({ method, onSubmit, typo }: { method: MethodDef; onSubmit: (t: File | string) => void; typo?: { message: string; position?: number } }) {
  const Input = method.ReceiverInput!
  return (
    <div className="panel mt-5 rounded-[22px] p-5">
      <p className="mb-4 flex items-center gap-2 text-[14px] text-text-2">
        <MethodIcon id={method.id} width={18} height={18} /> {method.receiveHint}
      </p>
      <Suspense fallback={<Loader2 className="animate-spin text-text-2" />}>
        <Input onSubmit={(i) => onSubmit(i.kind === 'text' ? i.text : new File([i.bytes as BlobPart], i.name, { type: i.type }))} error={typo ?? null} />
      </Suspense>
    </div>
  )
}

function Reveal({ opened, onAgain }: { opened: { meta: StoredMeta; blob: Blob }; onAgain: () => void }) {
  const { meta, blob } = opened
  const [cat, setCat] = useState(() => categorize(meta.name, meta.type, new Uint8Array()))
  useEffect(() => {
    blob.slice(0, 64).arrayBuffer().then((b) => setCat(categorize(meta.name, meta.type, new Uint8Array(b))))
  }, [blob, meta])
  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0">
        <Preview blob={blob} meta={meta} category={cat} />
      </div>
      <div>
        <p className="text-[13px] text-text-2">Unlocked</p>
        <h2 className="mt-1 break-words text-[clamp(24px,3vw,34px)] font-semibold leading-tight tracking-[-0.015em]">{meta.name || 'Untitled'}</h2>
        <p className="mono mt-2 text-[13px] text-text-2">
          {meta.type || 'unknown type'} · {formatBytes(meta.size)}
        </p>
        {meta.note && (
          <blockquote className="panel mt-6 rounded-[20px] p-5">
            <p className="text-[13px] text-text-2">A note from your friend</p>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{meta.note}</p>
          </blockquote>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <ChromeButton onClick={() => saveBlob(blob, meta.name || 'unlocked-file')} autoFocus>
            <Download size={17} strokeWidth={1.6} /> Download
          </ChromeButton>
          <MetalButton onClick={onAgain}>Done</MetalButton>
        </div>
        <div className="relative mt-10 hidden h-28 w-28 lg:block">
          <MercuryAnchor className="absolute inset-0" shape="drop" scale={0.7} irid={0.9} progress={1} />
        </div>
      </div>
    </div>
  )
}

export { keyCarriers }
