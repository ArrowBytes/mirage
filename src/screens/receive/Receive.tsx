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
  const [byHand, setByHand] = useState(false)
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
      const good = d.kind === 'vault' || d.kind === 'key' || d.kind === 'part'
      if (good) {
        play('swallow')
        mercury.pulse()
      } else play('error')
      const done = d
      // Something that worked replaces earlier "not recognised" or mistyped attempts.
      setItems((it) => it.filter((i) => !good || i.id === id || !(i.d?.kind === 'unknown' || i.d?.kind === 'typo')).map((i) => (i.id === id ? { ...i, d: done } : i)))
      if (good) setError(null)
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

  const vaultItem = items.find((i) => i.d?.kind === 'vault')
  const partItem = items.find((i) => i.d?.kind === 'part')
  const keyItems = items.filter((i) => i.d?.kind === 'key')
  const checking = items.filter((i) => !i.d)
  const problems = items.filter((i) => i.d?.kind === 'unknown' || i.d?.kind === 'typo')
  const typoForCarrier = typos.find((t) => vault?.carrier && t.method.id === vault.carrier.id)
  const remove = (id: number) => setItems((x) => x.filter((i) => i.id !== id))
  const head = !items.length
    ? { title: 'Drop what you received.', sub: 'Add the locked file and the key your friend sent, in any order. Mirage works out which is which.' }
    : ready && !needPassword
      ? { title: 'Ready to unlock.', sub: 'Both pieces are here.' }
      : needPassword
        ? { title: 'Type the password.', sub: 'This file is locked with a password. Your friend should have told you it separately.' }
        : vault
          ? { title: 'Now add the key.', sub: vault.carrier ? `Your friend sent it as ${vault.carrier.noun}.` : 'Your friend sent it separately: words, emoji, a QR code or a link.' }
          : partItem
            ? { title: 'Add the other half.', sub: 'This file was split in two. Add the second half your friend sent.' }
            : { title: 'Now add the locked file.', sub: keyItems.length ? 'Got the key. Add the file, photo, song or message it opens.' : 'Mirage didn’t recognise that. Add the file or key your friend sent.' }

  return (
    <main
      className="mx-auto w-full max-w-[1560px] px-5 pb-6 pt-1 sm:px-10 sm:pb-20 sm:pt-10 lg:px-16"
      onDragOver={(e) => stage === 'collect' && (e.preventDefault(), setOver(true))}
      onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
      onDrop={(e) => {
        if (stage !== 'collect') return
        e.preventDefault()
        setOver(false)
        void add(Array.from(e.dataTransfer.files))
      }}
    >
      <input ref={fileRef} type="file" multiple className="hidden" tabIndex={-1} onChange={(e) => (void add(Array.from(e.target.files ?? [])), (e.target.value = ''))} />
      <MirageStage stepKey={stage}>
        {stage === 'collect' && (
          <div className="grid gap-4 sm:gap-10 lg:grid-cols-[minmax(0,1.25fr)_1fr]">
            <div className="max-w-[720px]">
              <h2 className="text-[clamp(24px,3.6vw,52px)] font-semibold leading-tight tracking-[-0.02em]">{head.title}</h2>
              <p className="mt-1.5 max-w-[56ch] text-[14px] leading-snug text-text-2 sm:mt-2 sm:text-[15.5px]">{head.sub}</p>

              {items.length > 0 && (
                <ol className="mt-4 space-y-2 sm:mt-7" aria-label="What Mirage has" aria-live="polite">
                  <Slot
                    n={1}
                    title="Locked file"
                    item={vaultItem ?? partItem}
                    filledTitle={vaultItem ? 'Locked file' : partItem ? `One of ${(partItem.d as Extract<Detected, { kind: 'part' }>).method.noun}` : ''}
                    filledSub={vaultItem ? `${(vaultItem.d as Extract<Detected, { kind: 'vault' }>).label} · ${formatBytes((vaultItem.d as Extract<Detected, { kind: 'vault' }>).blob.size)}` : 'Add the other half to finish it.'}
                    partial={!vaultItem && !!partItem}
                    emptySub="The file, photo, song or message your friend sent"
                    onRemove={remove}
                  />
                  {needPassword ? (
                    <Slot n={2} title="Password" emptySub="Type it below" />
                  ) : keyItems.length ? (
                    keyItems.map((k, i) => <Slot key={k.id} n={2} title="Key" item={k} filledTitle={i ? 'Another key' : 'Key'} filledSub={`${(k.d as Extract<Detected, { kind: 'key' }>).method?.name ?? 'Key link'} · ready`} onRemove={remove} />)
                  ) : (
                    <Slot n={2} title="Key" emptySub={vault?.carrier ? `Sent as ${vault.carrier.noun}` : 'Words, emoji, a QR code, a link…'} />
                  )}
                  {checking.map((it) => (
                    <li key={it.id} className="flex items-center gap-2 px-1 text-[13.5px] text-text-2">
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Checking {it.label}…
                    </li>
                  ))}
                </ol>
              )}

              {needPassword && (
                <div className="well mt-4 flex items-center gap-2 rounded-[16px] pl-4">
                  <Lock size={16} className="text-text-3" aria-hidden="true" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && password && unlock()} aria-label="Password" placeholder="Password" autoComplete="off" autoFocus className="mono h-12 flex-1 bg-transparent text-[15px] outline-none" />
                </div>
              )}

              {!ready && !needPassword && (
                <div className="mt-4 sm:mt-6">
                  {!vault && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => fileRef.current?.click()}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), fileRef.current?.click())}
                      aria-label={items.length ? 'Choose the locked file' : 'Choose files, or drop them here'}
                      className={cx('well flex cursor-pointer flex-col items-center justify-center rounded-[20px] p-4 text-center transition-shadow sm:rounded-[24px] sm:p-6', items.length ? 'min-h-[76px] sm:min-h-[110px]' : 'min-h-[92px] sm:min-h-[150px]', over && 'shadow-[inset_0_2px_4px_rgba(0,0,0,.7),0_0_0_1px_rgba(90,216,255,.4)]')}
                    >
                      <p className="text-[16px] font-semibold">
                        <span className="sm:hidden">{partItem ? 'Choose the other half' : items.length ? 'Choose the locked file' : 'Tap to choose files'}</span>
                        <span className="hidden sm:inline">{partItem ? 'Drop the other half here' : items.length ? 'Drop the locked file here' : 'Drop files here'}</span>
                      </p>
                      <p className="mt-1 text-[13px] text-text-2 sm:text-[13.5px]">
                        <span className="sm:hidden">{items.length ? 'it may look like a photo, song or other file' : 'the locked file, photo, song…'}</span>
                        <span className="hidden sm:inline">or click to choose · {items.length ? 'it may look like a photo, song or other file' : 'the locked file, photo, song…'}</span>
                      </p>
                    </div>
                  )}
                  <form
                    className={cx('flex items-stretch gap-2', !vault && 'mt-3')}
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (text.trim()) void add([text])
                      setText('')
                    }}
                  >
                    <label htmlFor="paste" className="sr-only">
                      {vault ? 'Paste the key' : 'Paste text you received'}
                    </label>
                    <textarea
                      id="paste"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), e.currentTarget.form?.requestSubmit())}
                      rows={2}
                      autoFocus={!!vault}
                      placeholder={vault ? `Paste ${vault.carrier?.noun ?? 'the key or key link'} here` : keyItems.length ? '…or paste a disguised message' : '…or paste text: the key, a key link, or a disguised message'}
                      className="well h-[64px] min-w-0 flex-1 resize-none rounded-[16px] px-3.5 py-2.5 text-[15px] outline-none sm:h-[76px] sm:rounded-[18px] sm:p-4"
                    />
                    <div className="shrink-0 self-center">
                      <MetalButton type="submit" disabled={!text.trim()} aria-label="Add text">
                        Add
                      </MetalButton>
                    </div>
                  </form>
                  {vault && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 text-[13.5px] text-text-2">
                      {vault.carrier && !vault.carrier.ReceiverInput && <p className="w-full pt-1">{vault.carrier.receiveHint}</p>}
                      <button type="button" className="min-h-11 px-1 font-semibold text-text underline decoration-white/30 underline-offset-4" onClick={() => fileRef.current?.click()}>
                        Choose a file instead
                      </button>
                      {vault.carrier?.ReceiverInput && (
                        <>
                          <button type="button" className="min-h-11 px-1 font-semibold text-text underline decoration-white/30 underline-offset-4" aria-expanded={byHand} onClick={() => setByHand((v) => !v)}>
                            {byHand ? 'Hide' : 'Type it in by hand'}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {vault?.carrier?.ReceiverInput && byHand && <CarrierInput method={vault.carrier} onSubmit={(t) => add([t])} typo={typoForCarrier?.error} />}
                </div>
              )}

              {problems.map((it) => (
                <Problem key={it.id} item={it} onFix={(s) => add([s])} onDismiss={() => remove(it.id)} />
              ))}
              {error && (
                <p role="alert" className="mt-4 rounded-[14px] bg-danger/10 px-4 py-3 text-[14.5px] text-danger">
                  {error}
                </p>
              )}

              {ready ? (
                <div className="mt-5 sm:mt-8">
                  <ChromeButton onClick={unlock} autoFocus={!needPassword}>
                    <KeyRound size={17} strokeWidth={1.6} /> Unlock
                  </ChromeButton>
                </div>
              ) : (
                !items.length && (
                  <p className="mt-5 text-[14px] text-text-2 sm:mt-8">
                    Want to send a file instead?{' '}
                    <button type="button" className="min-h-11 px-1 font-semibold text-text underline decoration-white/30 underline-offset-4" onClick={onExit}>
                      Lock a file
                    </button>
                  </p>
                )
              )}
            </div>

            <aside className="hidden lg:block">
              <div className="relative mx-auto aspect-square w-[220px]">
                <MercuryAnchor className="absolute inset-0" shape={vault?.carrier?.morph ?? 'drop'} scale={0.75} irid={ready ? 0.7 : 0} />
              </div>
            </aside>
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

function Slot({ n, title, item, filledTitle, filledSub, emptySub, partial, onRemove }: { n: number; title: string; item?: Item; filledTitle?: string; filledSub?: string; emptySub?: string; partial?: boolean; onRemove?: (id: number) => void }) {
  if (!item)
    return (
      <li className="flex items-center gap-3 rounded-[16px] border border-dashed border-white/15 p-3 sm:rounded-[18px] sm:p-4">
        <span className="mono grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/20 text-[12px] text-text-2" aria-hidden="true">
          {n}
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-text-2">{title}</p>
          <p className="mt-0.5 text-[13.5px] leading-snug text-text-3">{emptySub}</p>
        </div>
        <span className="sr-only">: still needed</span>
      </li>
    )
  return (
    <li className="panel flex items-center gap-3 rounded-[16px] p-3 sm:rounded-[18px] sm:p-4">
      <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full', partial ? 'bg-amber/15 text-amber' : 'bg-ok/15 text-ok')} aria-hidden="true">
        {partial ? <CircleAlert size={14} /> : <Check size={14} strokeWidth={2.4} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{filledTitle}</p>
        <p className="mt-0.5 break-words text-[13.5px] leading-snug text-text-2">{filledSub}</p>
      </div>
      {onRemove && item.id > 0 && (
        <button onClick={() => onRemove(item.id)} className="btn btn-ghost -my-1 -mr-2 h-11 w-11 p-0" aria-label={`Remove ${item.label}`}>
          <X size={16} />
        </button>
      )}
    </li>
  )
}

function Problem({ item, onFix, onDismiss }: { item: Item; onFix: (s: string) => void; onDismiss: () => void }) {
  const d = item.d!
  const typo = d.kind === 'typo' ? d : null
  return (
    <div role="alert" className={cx('mt-3 flex items-start gap-3 rounded-[16px] p-3.5 text-[14px] sm:p-4', typo ? 'bg-amber/10' : 'bg-danger/10')}>
      <CircleAlert size={17} className={cx('mt-0.5 shrink-0', typo ? 'text-amber' : 'text-danger')} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{typo ? `The key (${typo.method.name.toLowerCase()}) has a mistake` : `Mirage didn’t recognise “${item.label}”`}</p>
        <p className="mt-0.5 break-words leading-snug text-text-2">{typo ? typo.error.message : d.kind === 'unknown' ? d.reason : ''}</p>
        {typo?.error.suggestion && (
          <div className="mt-2">
            <MetalButton onClick={() => onFix(typo.error.suggestion!)}>Use the fixed version</MetalButton>
          </div>
        )}
      </div>
      <button onClick={onDismiss} className="btn btn-ghost -my-2 -mr-2 h-11 w-11 shrink-0 p-0" aria-label="Dismiss">
        <X size={16} />
      </button>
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
