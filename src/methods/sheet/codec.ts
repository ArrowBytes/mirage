/**
 * Fake spreadsheet: an expenses CSV. Each row carries 7 bytes: one picks the
 * description (16 vendors × 16 items), two make the amount, four make the invoice reference.
 * Dates and categories are decoration.
 */
import { fromUtf8, randomBytes, utf8 } from '../../lib/bytes'
import { MirageError } from '../../lib/errors'
import { frame, needed, unframe } from '../shared/frame'
import type { TransformCodec } from '../types'

const VENDORS = ['Northwind', 'Bluebird', 'Atlas', 'Harbor', 'Juniper', 'Copperline', 'Meridian', 'Oakridge', 'Pinecrest', 'Redfern', 'Silverleaf', 'Tidewater', 'Union', 'Westgate', 'Yellowstone', 'Zephyr']
const ITEMS: [string, string][] = [
  ['Office supplies', 'Supplies'], ['Printer toner', 'Supplies'], ['Coffee beans', 'Kitchen'], ['Team lunch', 'Meals'],
  ['Taxi', 'Travel'], ['Train tickets', 'Travel'], ['Hotel', 'Travel'], ['Software licence', 'Software'],
  ['Cloud hosting', 'Software'], ['Phone bill', 'Utilities'], ['Internet', 'Utilities'], ['Courier', 'Shipping'],
  ['Postage', 'Shipping'], ['Cleaning', 'Facilities'], ['Repairs', 'Facilities'], ['Conference fee', 'Events'],
]
const ROW = 7
export const MAX_VAULT = 2 * 1024 * 1024
const HEADER = 'Date,Description,Category,Amount,Reference'

const desc = (b: number) => `${VENDORS[b >> 4]} ${ITEMS[b & 15][0]}`
const DESC = new Map(Array.from({ length: 256 }, (_, b) => [desc(b), b]))

export const codec: TransformCodec = {
  capacity: () => MAX_VAULT,
  async encode(vault) {
    if (vault.length > MAX_VAULT) throw new MirageError('too-big', 'The spreadsheet holds files up to 2 MB.')
    const data = frame(vault)
    const rows = Math.ceil(data.length / ROW)
    const padded = new Uint8Array(rows * ROW)
    padded.set(data)
    padded.set(randomBytes(padded.length - data.length), data.length)
    const lines = [HEADER]
    let day = Date.UTC(2026, 0, 2) + (randomBytes(1)[0] % 60) * 864e5
    const step = randomBytes(rows)
    for (let r = 0; r < rows; r++) {
      const b = padded.subarray(r * ROW, (r + 1) * ROW)
      const amount = ((b[1] << 8) | b[2]) / 100
      const ref = 'INV-' + Array.from(b.subarray(3), (x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
      lines.push(`${new Date(day).toISOString().slice(0, 10)},${desc(b[0])},${ITEMS[b[0] & 15][1]},${amount.toFixed(2)},${ref}`)
      if (step[r] % 3 === 0) day += 864e5
    }
    return { files: [{ name: 'expenses.csv', type: 'text/csv', data: utf8(lines.join('\r\n') + '\r\n') }], display: { rows } }
  },
  async decode(inputs) {
    const f = inputs.find((i) => i.kind === 'file') ?? inputs[0]
    const text = f.kind === 'text' ? f.text : fromUtf8(f.bytes)
    const lines = text.split(/\r?\n/).filter((l) => l.trim())
    if (lines[0]?.trim() !== HEADER) throw new MirageError('not-mirage', 'Not a Mirage spreadsheet.')
    const out: number[] = []
    let total = Infinity
    for (let i = 1; i < lines.length && out.length < total; i++) {
      const c = lines[i].split(',')
      const d = DESC.get(c[1])
      const cents = Math.round(Number(c[3]) * 100)
      const m = /^INV-([0-9A-F]{8})$/i.exec(c[4]?.trim() ?? '')
      if (d === undefined || !m || !(cents >= 0 && cents < 65536)) throw new MirageError(i === 1 ? 'not-mirage' : 'damaged', `Row ${i + 1} of the spreadsheet was changed.`)
      out.push(d, cents >> 8, cents & 255, ...m[1].match(/../g)!.map((h) => parseInt(h, 16)))
      if (i === 1) total = needed(new Uint8Array(out))
    }
    return unframe(new Uint8Array(out))
  },
}
