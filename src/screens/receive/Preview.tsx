import { FileQuestion } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { StoredMeta } from '../../crypto/vault'
import type { FileMeta } from '../../methods/types'

const SAFE: Record<string, RegExp> = {
  image: /^image\/(png|jpeg|gif|webp|avif|bmp|heic|heif|x-icon)$/i,
  video: /^video\/(mp4|webm|ogg|quicktime|x-matroska|3gpp)$/i,
  audio: /^audio\/(mpeg|mp4|aac|ogg|opus|wav|x-wav|wave|webm|flac|x-flac|x-m4a)$/i,
}
const FALLBACK: Record<string, string> = { image: 'image/png', video: 'video/mp4', audio: 'audio/mpeg' }
export function safeMediaType(category: string, type: string): string {
  const re = SAFE[category]
  if (!re) return 'application/octet-stream'
  return re.test(type) ? type : FALLBACK[category]
}

/** Inline preview of the unlocked file. Untrusted content: no HTML rendering, no scripts. */
export function Preview({ blob, meta, category }: { blob: Blob; meta: StoredMeta; category: FileMeta['category'] }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    // The stored MIME type comes from the sender: only pass through known media types,
    // so a blob URL can never be an HTML/SVG document in this origin ("open in new tab").
    const safeType = safeMediaType(category, meta.type)
    const u = URL.createObjectURL(new Blob([blob], { type: safeType }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob, meta, category])
  const frame = 'panel overflow-hidden rounded-[26px]'
  if (!url) return null
  if (category === 'image' && !/svg/i.test(meta.type)) return <div className={`${frame} grid place-items-center p-3`}><img src={url} alt={meta.name} className="max-h-[min(70vh,560px)] min-h-[160px] w-auto min-w-[160px] max-w-full rounded-[18px] object-contain max-sm:max-h-[38vh]" /></div>
  if (category === 'video') return <div className={`${frame} p-3`}><video src={url} controls playsInline className="max-h-[70vh] w-full rounded-[18px] bg-black" /></div>
  if (category === 'audio') return <div className={`${frame} p-8`}><audio src={url} controls className="w-full" /></div>
  if (category === 'pdf') return <PdfPreview blob={blob} />
  if (category === 'text' || /svg/i.test(meta.type)) return <TextPreview blob={blob} />
  return (
    <div className={`${frame} grid min-h-[280px] place-items-center p-10 text-center`}>
      <div>
        <FileQuestion size={40} strokeWidth={1.2} className="mx-auto text-text-2" aria-hidden="true" />
        <p className="mt-3 text-[15px] text-text-2">No preview for this kind of file. Download it to open it.</p>
      </div>
    </div>
  )
}

function TextPreview({ blob }: { blob: Blob }) {
  const [t, setT] = useState('')
  useEffect(() => {
    blob.slice(0, 200_000).text().then(setT)
  }, [blob])
  return <pre className="panel mono max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-[26px] p-6 text-[13px] leading-relaxed">{t}{blob.size > 200_000 ? '\n…' : ''}</pre>
}

function PdfPreview({ blob }: { blob: Blob }) {
  const box = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState(0)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
        if (cancelled) return
        setPages(doc.numPages)
        const el = box.current!
        el.innerHTML = ''
        for (let i = 1; i <= Math.min(doc.numPages, 5); i++) {
          const page = await doc.getPage(i)
          const vp = page.getViewport({ scale: 1.4 })
          const c = document.createElement('canvas')
          c.width = vp.width
          c.height = vp.height
          c.className = 'w-full rounded-[12px] bg-white'
          c.setAttribute('aria-label', `Page ${i}`)
          el.appendChild(c)
          await page.render({ canvas: c, viewport: vp }).promise
          if (cancelled) return
        }
      } catch {
        setErr(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [blob])
  if (err) return <div className="panel rounded-[26px] p-10 text-center text-text-2">This PDF can’t be previewed. Download it to open it.</div>
  return (
    <div className="panel max-h-[72vh] overflow-y-auto rounded-[26px] p-4">
      <div ref={box} className="space-y-3" />
      {pages > 5 && <p className="mt-3 text-center text-[13px] text-text-2">Showing 5 of {pages} pages</p>}
    </div>
  )
}
