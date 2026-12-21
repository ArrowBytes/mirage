/** Save / copy / share helpers. */

type SavePicker = (o: { suggestedName: string }) => Promise<{ createWritable(): Promise<{ write(b: Blob): Promise<void>; close(): Promise<void> }> }>

export async function saveBlob(blob: Blob, name: string): Promise<void> {
  const picker = (window as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker
  if (picker && blob.size > 50 * 1024 * 1024) {
    try {
      const h = await picker({ suggestedName: name })
      const w = await h.createWritable()
      await w.write(blob)
      await w.close()
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  // Always download as opaque bytes: the type may come from a stranger, and some browsers
  // render certain types inline instead of saving them.
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function canShareFiles(): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Uint8Array(1)], 'x.bin')] })
  } catch {
    return false
  }
}

export async function shareFile(blob: Blob, name: string): Promise<boolean> {
  try {
    await navigator.share({ files: [new File([blob], name, { type: blob.type || 'application/octet-stream' })] })
    return true
  } catch {
    return false
  }
}

export async function shareText(text: string): Promise<boolean> {
  try {
    await navigator.share({ text })
    return true
  } catch {
    return false
  }
}
