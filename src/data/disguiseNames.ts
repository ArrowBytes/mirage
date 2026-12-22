/**
 * File names for disguised files: a plain default that fits what the file looks like,
 * plus a few styles ("a screenshot", "a camera photo"). Never random hex.
 */

export interface NameStyle {
  label: string
  base: string
}

/** The extension each disguise produces. Text-only disguises have none. */
export const DISGUISE_EXT: Record<string, string> = {
  photo: 'png',
  noise: 'png',
  song: 'wav',
  games: 'pgn',
  sheet: 'csv',
  fasta: 'fasta',
  tune: 'mid',
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const rand = (lo: number, hi: number) => lo + (crypto.getRandomValues(new Uint32Array(1))[0] % (hi - lo + 1))

/** Strips the extension and anything that isn't allowed in a file name. */
export function cleanBase(s: string): string {
  return s
    // Drop an extension like .jpg or .mp3, but not a number like the seconds in "at 14.32.10".
    .replace(/\.(?=[a-z0-9]*[a-z])[a-z0-9]{1,5}$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
}

export function nameStyles(methodId: string, coverName?: string, now = new Date()): NameStyle[] {
  const d = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const t = `${pad(now.getHours())}.${pad(now.getMinutes())}.${pad(now.getSeconds())}`
  const month = now.toLocaleString('en', { month: 'long' })
  const cover = coverName ? cleanBase(coverName) : ''
  const screenshot = { label: 'Screenshot', base: `Screenshot ${d} at ${t}` }
  const camera = { label: 'Camera photo', base: `IMG_${rand(1000, 9999)}` }
  const chat = { label: 'Chat photo', base: `IMG-${d.replace(/-/g, '')}-WA${pad(rand(1, 99), 4)}` }
  switch (methodId) {
    case 'photo':
      return [{ label: cover ? 'Same as your photo' : 'Plain name', base: cover || 'Desert at dusk' }, camera, screenshot, chat]
    case 'noise':
      return [{ label: 'Plain name', base: 'Abstract art' }, screenshot, camera]
    case 'song':
      return [{ label: cover ? 'Same as your song' : 'Plain name', base: cover || 'Ambient' }, { label: 'Voice memo', base: `New Recording ${rand(2, 40)}` }, { label: 'Recording', base: `Audio ${d} ${t.replace(/\./g, '-')}` }]
    case 'games':
      return [{ label: 'Plain name', base: `Club games ${month} ${now.getFullYear()}` }, { label: 'Export', base: `lichess_games_${d}` }]
    case 'sheet':
      return [{ label: 'Plain name', base: `Expenses ${month} ${now.getFullYear()}` }, { label: 'Export', base: `export_${d}` }]
    case 'fasta':
      return [{ label: 'Plain name', base: `Sample sequence ${rand(10, 99)}` }, { label: 'Lab style', base: `seq_${rand(10000, 99999)}` }]
    case 'tune':
      return [{ label: 'Plain name', base: 'Melody' }, { label: 'Voice memo', base: `Tune ${rand(2, 40)}` }]
    default:
      return []
  }
}
