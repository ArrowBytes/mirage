import { Check, Copy, Download, ListOrdered, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ChromeButton, CompatBadge, cx, MetalButton, Sheet, WhatsThis } from '../../components/ui'
import { PLATFORM_ORDER, PLATFORMS } from '../../data/platforms'
import { formatBytes } from '../../lib/bytes'
import { canShareFiles, copyText, saveBlob, shareFile, shareText } from '../../lib/save'
import { MercuryAnchor } from '../../mercury/Anchor'
import { MethodIcon } from '../../methods/icons'
import { siteOrigin } from '../../methods/shared/link'
import type { PlatformId } from '../../methods/types'
import { play } from '../../sound'
import type { JobResult, Piece, SendConfig } from './job'
import { EXACT_FILE } from '../../methods/shared/compat'

export function ResultStep({ cfg, result, onAgain }: { cfg: SendConfig; result: JobResult; onAgain: () => void }) {
  const pieces = result.pieces
  const twoChannels = cfg.platforms.length === 2
  const friendMsg = useMemo(() => {
    const site = siteOrigin().replace(/^https?:\/\//, '')
    if (result.password) return `Open ${site}, drop in the file I sent and type the password we agreed on. It unlocks on your device.`
    if (pieces.length > 1) return `Open ${site} and drop in both things I sent you (the file and the key). It unlocks on your device.`
    return `Open ${site} and drop in what I sent you. It unlocks on your device.`
  }, [pieces, result.password])

  return (
    <div>
      <div className="relative flex items-start justify-between gap-6">
        <div>
          <h2 className="pr-24 text-[clamp(24px,3.2vw,48px)] sm:pr-0 font-semibold leading-tight tracking-[-0.02em]">Ready to send.</h2>
          <p className="mt-1.5 max-w-[56ch] text-[14px] leading-snug text-text-2 sm:mt-2 sm:text-[15.5px]">
            <span className="sm:hidden">{pieces.length > 1 ? 'Your friend needs both pieces. ' : result.password ? 'Send this; share the password another way. ' : 'Send this to your friend. '}</span>
            <span className="hidden sm:inline">
            {pieces.length > 1
              ? twoChannels
                ? `Send these ${pieces.length} pieces on the two apps you picked. Your friend needs both.`
                : 'Your friend needs both pieces. Sending them on two different apps is safer.'
              : result.password
                ? 'Send this, then tell your friend the password another way.'
                : 'Send this to your friend.'}{' '}
            </span>
            <WhatsThis term="Is this safe?">
              Your file is encrypted with XChaCha20-Poly1305, a modern, audited cipher. Without the key nobody can open it, not even Mirage. The disguise hides that a file exists; the encryption is what protects it.
            </WhatsThis>
          </p>
        </div>
        <button onClick={onAgain} className="btn btn-ghost absolute -right-2 -top-1.5 px-3 text-[13.5px] sm:hidden">
          New file
        </button>
        <div className="relative hidden h-24 w-24 shrink-0 sm:block">
          <MercuryAnchor className="absolute inset-0" shape="drop" scale={0.75} irid={0.9} progress={1} />
        </div>
      </div>

      <ol className="mt-3 grid gap-2 sm:mt-8 sm:gap-4 lg:grid-cols-2 xl:gap-6">
        {pieces.map((p, i) => (
          <PieceCard key={p.id} piece={p} n={i + 1} />
        ))}
        {result.password && (
          <li className="panel rounded-[20px] p-3.5 sm:rounded-[24px] sm:p-6">
            <p className="text-[13px] text-text-2">{pieces.length + 1}. Password</p>
            <p className="mt-1 text-[14px] leading-snug sm:mt-2 sm:text-[15px]">Your friend types it to open the file. Don’t send it in the same chat.</p>
            <PasswordReveal pw={result.password} />
          </li>
        )}
      </ol>

      <div className="mt-3 sm:mt-8">
        <div className="well flex items-center gap-3 rounded-[18px] p-3 pl-4 sm:block sm:rounded-[20px] sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] text-text-2 sm:text-[13px]">Message for your friend</p>
            <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug sm:mt-1.5 sm:line-clamp-none sm:text-[15.5px]">{friendMsg}</p>
          </div>
          <div className="shrink-0 sm:mt-3">
            <CopyButton text={friendMsg} label="Copy message" short="Copy" />
          </div>
        </div>
      </div>

      <div className="mt-10 hidden flex-wrap gap-3 sm:flex">
        <ChromeButton onClick={onAgain}>Lock another file</ChromeButton>
      </div>
    </div>
  )
}

function PasswordReveal({ pw }: { pw: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-4">
      <span className="well mono flex min-h-11 items-center rounded-[12px] px-4 text-[14px]">{show ? pw : '•'.repeat(Math.min(pw.length, 18))}</span>
      <button className="btn btn-ghost" onClick={() => setShow((s) => !s)}>
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

/** A short button label for phones: "part-1" for parts, "WAV" / "MID" when only the extension differs. */
function phoneName(name: string, files: { name: string }[]) {
  const stem = (n: string) => n.replace(/\.[^.]+$/, '')
  const sameStem = files.every((f) => stem(f.name) === stem(name))
  return sameStem ? (name.split('.').pop() ?? name).toUpperCase() : stem(name)
}

function CopyButton({ text, label, short }: { text: string; label: string; short?: string }) {
  const [done, setDone] = useState(false)
  return (
    <MetalButton
      onClick={async () => {
        if (await copyText(text)) {
          play('select')
          setDone(true)
          setTimeout(() => setDone(false), 1600)
        }
      }}
    >
      {done ? <Check size={16} /> : <Copy size={16} strokeWidth={1.6} />}{' '}
      {done ? (
        'Copied'
      ) : short ? (
        <>
          <span className="sm:hidden">{short}</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : (
        label
      )}
    </MetalButton>
  )
}

function PieceCard({ piece, n }: { piece: Piece; n: number }) {
  const [platform, setPlatform] = useState<PlatformId>(piece.channel)
  const p = PLATFORMS[platform]
  const files = useMemo(
    () => (piece.blob ? [{ name: piece.fileName ?? 'locked.mirage', blob: piece.blob }] : piece.files.map((f) => ({ name: f.name, blob: new Blob([f.data as BlobPart], { type: f.type }) }))),
    [piece],
  )
  const steps = piece.sendAs === 'text' ? p.sendText : piece.sendAs === 'image' ? p.sendImage : p.sendFile
  const compat = piece.method ? piece.method.compat[platform] : piece.sendAs === 'file' ? EXACT_FILE[platform] : { level: 'ok' as const, why: 'Plain text arrives exactly as sent.' }
  const share = canShareFiles()
  const [imgUrl, setImgUrl] = useState<string | null>(null)
  useEffect(() => {
    const f = piece.sendAs === 'image' ? files[0] : piece.id === 'disguise' ? files.find((x) => x.blob.type.startsWith('image/')) : undefined
    if (!f) return
    const u = URL.createObjectURL(f.blob)
    setImgUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [piece, files])
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  useEffect(() => {
    const a = files.find((f) => f.blob.type === 'audio/wav')
    if (!a) return
    const u = URL.createObjectURL(a.blob)
    setAudioUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [files])
  const [howOpen, setHowOpen] = useState(false)
  const howTo = (
    <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-text-2">How to send it on</p>
          <CompatBadge platform={p.name} compat={compat} />
        </div>
        <div className="-mx-1 mt-3 flex flex-wrap gap-1 px-1 pb-1" role="radiogroup" aria-label="App">
          {PLATFORM_ORDER.map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={platform === id}
              onClick={() => (play('select'), setPlatform(id))}
              className={cx('min-h-10 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition-colors', platform === id ? 'panel-raised text-text' : 'text-text-2 hover:text-text')}
            >
              {PLATFORMS[id].name.split(' ')[0]}
            </button>
          ))}
        </div>
        <ol className="mt-4 space-y-2">
          {steps.map((s, i) => (
            <li key={i} className={cx('flex gap-3 text-[14.5px] leading-snug')}>
              <span className="mono mt-0.5 w-4 shrink-0 text-[12px] text-text-3">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
    </>
  )
  return (
    <li data-piece={n} className="panel flex min-w-0 flex-col rounded-[20px] p-3.5 sm:rounded-[24px] sm:p-6">
      <div className="flex items-center gap-3 sm:gap-4">
        <span className="well relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[12px] sm:h-12 sm:w-12 sm:rounded-[14px]">
          <MethodIcon id={piece.method?.id ?? (piece.id === 'key' ? 'link' : 'vault')} />
          {imgUrl && piece.id === 'disguise' && <img src={imgUrl} alt="" className="absolute inset-0 h-full w-full object-cover sm:hidden" />}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">
            {n}. {piece.title}
          </p>
          <p className="truncate text-[16px] font-semibold first-letter:uppercase sm:text-[17px]">{piece.what}</p>
        </div>
        <button onClick={() => setHowOpen(true)} className="btn btn-ghost -mr-2 ml-auto shrink-0 px-2.5 text-[13px] sm:hidden" aria-label={`How to send the ${piece.title.toLowerCase()}`}>
          <ListOrdered size={16} strokeWidth={1.6} /> How
        </button>
      </div>

      {imgUrl && <img src={imgUrl} alt={`Your ${piece.title.toLowerCase()} as an image`} className={cx('mt-3 rounded-[14px] sm:mt-5', piece.id === 'disguise' ? 'hidden max-h-64 w-auto max-w-full sm:block' : 'w-20 sm:w-40')} />}
      {audioUrl && <audio controls src={audioUrl} className="mt-2 w-full sm:mt-5" aria-label="Listen to the melody" />}
      {piece.text && piece.sendAs === 'text' && (
        <pre className={cx('well mt-2 max-h-[3.4rem] overflow-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-[14px] px-3 py-2.5 leading-relaxed text-text sm:mt-5 sm:max-h-44 sm:p-4', piece.method?.id === 'emoji' ? 'font-sans text-[19px] tracking-[0.1em] sm:text-[24px] sm:tracking-[0.12em]' : piece.method?.id === 'iching' ? 'font-sans text-[19px] tracking-[0.06em] sm:text-[24px] sm:tracking-[0.08em]' : piece.method?.id === 'cards' ? 'font-sans text-[15px]' : piece.method?.id === 'words' ? 'font-sans text-[15.5px]' : 'mono text-[12.5px]')}>
          {piece.text.length > 1600 ? piece.text.slice(0, 1600) + '…' : piece.text}
        </pre>
      )}
      {files.length > 0 && piece.sendAs === 'file' && (
        <p className="mono mt-2 text-[12px] text-text-2 sm:mt-4 sm:text-[12.5px]">
          {files.map((f) => `${f.name} · ${formatBytes(f.blob.size)}`).join('  ')}
        </p>
      )}

      <div className="mt-2.5 flex gap-2 max-sm:*:px-3.5 sm:mt-5 sm:flex-wrap">
        {piece.text && piece.sendAs !== 'file' && <CopyButton text={piece.text} label={piece.sendAs === 'image' ? 'Copy link' : 'Copy'} short="Copy" />}
        {files.map((f) => (
          <MetalButton key={f.name} onClick={() => saveBlob(f.blob, f.name)} aria-label={files.length > 1 ? `Download ${f.name}` : 'Download'}>
            <Download size={16} strokeWidth={1.6} />{' '}
            {files.length > 1 ? (
              <>
                <span className="sm:hidden">{phoneName(f.name, files)}</span>
                <span className="hidden sm:inline">{f.name}</span>
              </>
            ) : (
              'Download'
            )}
          </MetalButton>
        ))}
        {share && files.length > 0 && (
          <MetalButton onClick={() => shareFile(files[0].blob, files[0].name)} aria-label="Share" className="max-sm:px-3.5">
            <Share2 size={16} strokeWidth={1.6} /> <span className="hidden sm:inline">Share</span>
          </MetalButton>
        )}
        {share && files.length === 0 && piece.text && (
          <MetalButton onClick={() => shareText(piece.text!)} aria-label="Share" className="max-sm:px-3.5">
            <Share2 size={16} strokeWidth={1.6} /> <span className="hidden sm:inline">Share</span>
          </MetalButton>
        )}
      </div>
      <Sheet open={howOpen} onOpenChange={setHowOpen} title={`Sending the ${piece.title.toLowerCase()}`}>
        {howTo}
      </Sheet>

      <div className="mt-6 hidden border-t border-hair pt-5 sm:block">{howTo}</div>
    </li>
  )
}
