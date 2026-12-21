import type { Compat, PlatformId } from '../types'

const ok = (why: string): Compat => ({ level: 'ok', why })
const doc = (why: string): Compat => ({ level: 'document-only', why })
const breaks = (why: string): Compat => ({ level: 'breaks', why })
export { ok, doc, breaks }

/** Short text that any chat app delivers unchanged. */
export const TEXT_EVERYWHERE: Record<PlatformId, Compat> = {
  whatsapp: ok('Plain text arrives exactly as sent.'),
  instagram: ok('Short text fits in one DM.'),
  telegram: ok('Plain text arrives exactly as sent.'),
  email: ok('Paste it into the message body.'),
  discord: ok('Fits in one message.'),
  drive: ok('Save it as a text file.'),
}

/** A file whose every byte matters (vault, PNG with hidden data, WAV). */
export const EXACT_FILE: Record<PlatformId, Compat> = {
  whatsapp: doc('Send it as a Document. Sent as a photo or video, WhatsApp recompresses it and the hidden data is lost.'),
  instagram: breaks('Instagram DMs recompress media and can’t send other files.'),
  telegram: doc('Send it as a File (without compression).'),
  email: ok('Attach it. Keep it under about 20 MB.'),
  discord: ok('Attach it. Free accounts can upload up to 10 MB.'),
  drive: ok('Drive, Dropbox, AirDrop and USB keep every byte.'),
}
