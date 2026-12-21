import { Archive, File as FileIcon, FileText, Film, Image as ImageIcon, Music } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBytes } from '../lib/bytes'
import type { FileMeta } from '../methods/types'

const ICON = { image: ImageIcon, video: Film, audio: Music, pdf: FileText, text: FileText, archive: Archive, other: FileIcon }
export const CATEGORY_LABEL: Record<FileMeta['category'], string> = { image: 'Image', video: 'Video', audio: 'Audio', pdf: 'PDF', text: 'Text', archive: 'Archive', other: 'File' }

export function FileCard({ file, meta, compact = false }: { file: Blob; meta: FileMeta; compact?: boolean }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (meta.category !== 'image' && meta.category !== 'video') return
    if (meta.size > 200 * 1024 * 1024 && meta.category === 'image') return
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file, meta])
  const I = ICON[meta.category]
  return (
    <div className={`panel flex items-center gap-4 ${compact ? 'p-3 pr-5' : 'p-4 pr-6'}`}>
      <div className={`well grid shrink-0 place-items-center overflow-hidden ${compact ? 'h-12 w-12 rounded-[12px]' : 'h-20 w-20 rounded-[16px]'}`}>
        {url && meta.category === 'image' ? (
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : url && meta.category === 'video' ? (
          <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        ) : (
          <I size={compact ? 20 : 28} strokeWidth={1.4} className="text-text-2" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0">
        <p className={`truncate font-semibold ${compact ? 'text-[15px]' : 'text-[17px]'}`}>{meta.name || 'Untitled'}</p>
        <p className="mono mt-0.5 text-[12.5px] text-text-2">
          {CATEGORY_LABEL[meta.category]} · {formatBytes(meta.size)}
        </p>
      </div>
    </div>
  )
}
