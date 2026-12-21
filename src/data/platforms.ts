/**
 * Platform facts. Values as of December 2026, from each service's help pages as remembered
 * at build time; no live lookup was possible during the unattended build. Re-check before relying on edge cases.
 */
import type { PlatformId } from '../methods/types'

export interface Platform {
  id: PlatformId
  name: string
  /** Largest file you can send intact (bytes). */
  maxFile: number
  /** Images/video/audio sent "normally" are recompressed. */
  recompresses: boolean
  /** Can send arbitrary files (documents) intact. */
  documents: boolean
  /** Characters per message. */
  maxChars: number
  /** Steps to send a file intact. */
  sendFile: string[]
  /** Steps to send text. */
  sendText: string[]
  /** Steps to send a picture where small compression is OK (QR codes). */
  sendImage: string[]
}

const MB = 1024 * 1024

export const PLATFORMS: Record<PlatformId, Platform> = {
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp',
    maxFile: 2048 * MB,
    recompresses: true,
    documents: true,
    maxChars: 65_000,
    sendFile: ['Open the chat and tap the paperclip (📎) or +.', 'Choose Document, not Photos & videos.', 'Pick the file and send. It arrives byte-for-byte.'],
    sendText: ['Copy it here.', 'Paste it into the chat and send.'],
    sendImage: ['Save the picture.', 'Send it as a normal photo.'],
  },
  instagram: {
    id: 'instagram',
    name: 'Instagram',
    maxFile: 0,
    recompresses: true,
    documents: false,
    maxChars: 1000,
    sendFile: ['Instagram DMs can’t send files intact. Send this piece another way (WhatsApp as Document, email, Drive).'],
    sendText: ['Copy it here.', 'Open the DM, paste and send.'],
    sendImage: ['Save the picture.', 'Send it from your gallery in the DM.'],
  },
  telegram: {
    id: 'telegram',
    name: 'Telegram',
    maxFile: 2048 * MB,
    recompresses: true,
    documents: true,
    maxChars: 4096,
    sendFile: ['Tap the paperclip.', 'Choose File (on desktop: untick “Compress images”).', 'Send. Up to 2 GB (4 GB with Premium).'],
    sendText: ['Copy it here.', 'Paste it into the chat and send.'],
    sendImage: ['Save the picture.', 'Send it as a photo.'],
  },
  email: {
    id: 'email',
    name: 'Email',
    maxFile: 20 * MB,
    recompresses: false,
    documents: true,
    maxChars: Infinity,
    sendFile: ['Attach the file to a new email.', 'Most providers allow about 20–25 MB. Bigger? Use a Drive link instead.'],
    sendText: ['Copy it here.', 'Paste it into the email body.'],
    sendImage: ['Attach the picture to the email.'],
  },
  discord: {
    id: 'discord',
    name: 'Discord',
    maxFile: 10 * MB,
    recompresses: false,
    documents: true,
    maxChars: 2000,
    sendFile: ['Drag the file into the chat, or tap +.', 'Free accounts can upload up to 10 MB (Nitro allows more).'],
    sendText: ['Copy it here.', 'Paste it into the message box and send. Over 2000 characters? Attach it as a .txt file.'],
    sendImage: ['Drag the picture into the chat.'],
  },
  drive: {
    id: 'drive',
    name: 'Drive / AirDrop / other',
    maxFile: Infinity,
    recompresses: false,
    documents: true,
    maxChars: Infinity,
    sendFile: ['Upload it to Google Drive, Dropbox or iCloud and share the link, or AirDrop it, or copy it to a USB stick.', 'These keep every byte.'],
    sendText: ['Save it as a text note, or paste it wherever you share things.'],
    sendImage: ['Share the picture file.'],
  },
}

export const PLATFORM_ORDER: PlatformId[] = ['whatsapp', 'instagram', 'telegram', 'email', 'discord', 'drive']
