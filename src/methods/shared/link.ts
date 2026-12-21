/** Key links: https://<site>/#k=<base64url packet>. The fragment never reaches a server. */
import { fromB64url, toB64url } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { PACKET_LEN, packetValid } from '../../crypto/keypacket'

export function siteOrigin(): string {
  return typeof location !== 'undefined' && location.origin.startsWith('http') ? location.origin : 'https://mirage.app'
}

export function makeKeyLink(packet: Uint8Array, origin = siteOrigin()): string {
  return `${origin}/#k=${toB64url(packet)}`
}

const RE = /#k=([A-Za-z0-9_-]{40,60})/

export function hasKeyLink(text: string): boolean {
  return RE.test(text)
}

export function parseKeyLink(text: string): Uint8Array {
  const m = text.match(RE)
  if (!m) throw new MirageError('not-mirage', 'That isn’t a Mirage key link.')
  let p: Uint8Array
  try {
    p = fromB64url(m[1])
  } catch {
    throw new MirageError('typo', 'This key link is broken. Copy the whole link again.')
  }
  if (p.length !== PACKET_LEN || !packetValid(p)) throw new MirageError('typo', 'This key link is incomplete or changed. Copy the whole link again.')
  return p
}
