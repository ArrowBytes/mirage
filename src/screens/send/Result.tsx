import { Check, Copy, Download, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ChromeButton, CompatBadge, cx, MetalButton, WhatsThis } from '../../components/ui'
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
    if (result.password) return `Open ${site}, drop in the file I sent and type the password I’ll give you. It unlocks on your device.`
    if (pieces.length > 1) return `Open ${site} and drop in both things I sent you (the file and the key). It unlocks on your device.`
    return `Open ${site} and drop in what I sent you. It unlocks on your device.`
  }, [pieces, result.password])

  return (
    <div>
      <div className="flex items-start justify-between gap-6">
        <div>
          <h2 className="text-[clamp(26px,3.6vw,38px)] font-semibold leading-tight tracking-[-0.02em]">Ready to send.</h2>
          <p className="mt-2 max-w-[56ch] text-[15.5px] text-text-2">
            {pieces.length > 1
              ? twoChannels
                ? `Send these ${pieces.length} pieces on the two apps you picked. Your friend needs both.`
                : 'Your friend needs both pieces. Sending them on two different apps is safer.'
              : result.password
                ? 'Send this, then tell your friend the password another way.'
                : 'Send this to your friend.'}{' '}
            <WhatsThis term="Is this safe?">
              Your file is encrypted with XChaCha20-Poly1305, a modern, audited cipher. Without the key nobody can open it, not even Mirage. The disguise hides that a file exists; the encryption is what protects it.
            </WhatsThis>
          </p>
        </div>
        <div className="relative hidden h-24 w-24 shrink-0 sm:block">
          <MercuryAnchor className="absolute inset-0" shape="drop" scale={0.75} irid={0.9} progress={1} />
        </div>
      </div>

      <ol className="mt-8 grid max-w-[1000px] gap-4 lg:grid-cols-2">
        {pieces.map((p, i) => (
          <PieceCard key={p.id} piece={p} n={i + 1} />
        ))}
        {result.password && (
          <li className="panel rounded-[24px] p-6">
            <p className="text-[13px] text-text-2">{pieces.length + 1}. Password</p>
            <p className="mt-2 text-[15px]">Tell your friend the password in person, on a call, or on a different app.</p>
            <PasswordReveal pw={result.password} />
          </li>
        )}
      </ol>

      <div className="mt-8 max-w-[1000px]">
        <div className="well rounded-[20px] p-5">
          <p className="text-[13px] text-text-2">Message for your friend</p>
          <p className="mt-1.5 text-[15.5px]">{friendMsg}</p>
          <div className="mt-3">
            <CopyButton text={friendMsg} label="Copy message" />
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <ChromeButton onClick={onAgain}>Lock another file</ChromeButton>
      </div>
    </div>
  )
}

function PasswordReveal({ pw }: { pw: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="well mono flex min-h-11 items-center rounded-[12px] px-4 text-[14px]">{show ? pw : '•'.repeat(Math.min(pw.length, 18))}</span>
      <button className="btn btn-ghost" onClick={() => setShow((s) => !s)}>
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

function CopyButton({ text, label }: { text: string; label: string }) {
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
      {done ? <Check size={16} /> : <Copy size={16} strokeWidth={1.6} />} {done ? 'Copied' : label}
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
  return (
    <li data-piece={n} className="panel flex min-w-0 flex-col rounded-[24px] p-6">
      <div className="flex items-center gap-4">
        <span className="well grid h-12 w-12 shrink-0 place-items-center rounded-[14px]">
          <MethodIcon id={piece.method?.id ?? (piece.id === 'key' ? 'link' : 'vault')} />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">
            {n}. {piece.title}
          </p>
          <p className="truncate text-[17px] font-semibold first-letter:uppercase">{piece.what}</p>
        </div>
      </div>

      {imgUrl && <img src={imgUrl} alt={`Your ${piece.title.toLowerCase()} as an image`} className={cx('mt-5 rounded-[14px]', piece.id === 'disguise' ? 'max-h-64 w-auto max-w-full' : 'w-40')} />}
      {audioUrl && <audio controls src={audioUrl} className="mt-5 w-full" aria-label="Listen to the melody" />}
      {piece.text && piece.sendAs === 'text' && (
        <pre className={cx('well mt-5 max-h-44 overflow-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-[14px] p-4 leading-relaxed text-text', piece.method?.id === 'emoji' ? 'font-sans text-[24px] tracking-[0.12em]' : piece.method?.id === 'iching' ? 'font-sans text-[24px] tracking-[0.08em]' : piece.method?.id === 'cards' ? 'font-sans text-[15px]' : piece.method?.id === 'words' ? 'font-sans text-[15.5px]' : 'mono text-[12.5px]')}>
          {piece.text.length > 1600 ? piece.text.slice(0, 1600) + '…' : piece.text}
        </pre>
      )}
      {files.length > 0 && piece.sendAs === 'file' && (
        <p className="mono mt-4 text-[12.5px] text-text-2">
          {files.map((f) => `${f.name} · ${formatBytes(f.blob.size)}`).join('  ')}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {piece.text && piece.sendAs !== 'file' && <CopyButton text={piece.text} label={piece.sendAs === 'image' ? 'Copy link' : 'Copy'} />}
        {files.map((f) => (
          <MetalButton key={f.name} onClick={() => saveBlob(f.blob, f.name)}>
            <Download size={16} strokeWidth={1.6} /> {files.length > 1 ? f.name : 'Download'}
          </MetalButton>
        ))}
        {share && files.length > 0 && (
          <MetalButton onClick={() => shareFile(files[0].blob, files[0].name)}>
            <Share2 size={16} strokeWidth={1.6} /> Share
          </MetalButton>
        )}
        {share && files.length === 0 && piece.text && (
          <MetalButton onClick={() => shareText(piece.text!)}>
            <Share2 size={16} strokeWidth={1.6} /> Share
          </MetalButton>
        )}
      </div>

      <div className="mt-6 border-t border-hair pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-text-2">How to send it on</p>
          <CompatBadge platform={p.name} compat={compat} />
        </div>
        <div className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="App">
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
      </div>
    </li>
  )
}
