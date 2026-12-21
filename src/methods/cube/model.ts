/** A sticker-level cube model: each sticker has a position and a facing; moves rotate them. */
import type { Move } from './codec'

type V = [number, number, number]
export interface Sticker {
  p: V
  n: V
  color: number
}

// Face order matches codec FACES: U D L R F B. Axis and layer for each, and the turn sign for "clockwise".
const AXIS = [1, 1, 0, 0, 2, 2]
const LAYER = [1, -1, -1, 1, 1, -1]
const NORMALS: V[] = [[0, 1, 0], [0, -1, 0], [-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1]]

export function solved(): Sticker[] {
  const s: Sticker[] = []
  NORMALS.forEach((n, color) => {
    const a = AXIS[color]
    const [u, v] = [0, 1, 2].filter((k) => k !== a)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1]) {
        const p: V = [0, 0, 0]
        p[a] = n[a]
        p[u] = i
        p[v] = j
        s.push({ p, n: [...n] as V, color })
      }
  })
  return s
}

/** Rotate a vector a quarter turn about an axis: dir = -1 is clockwise looking from + side. */
function rot(v: V, axis: number, dir: number): V {
  const [x, y, z] = v
  if (axis === 0) return [x, dir < 0 ? z : -z, dir < 0 ? -y : y]
  if (axis === 1) return [dir < 0 ? -z : z, y, dir < 0 ? x : -x]
  return [dir < 0 ? y : -y, dir < 0 ? -x : x, z]
}

export function apply(st: Sticker[], m: Move): Sticker[] {
  const a = AXIS[m.face]
  const layer = LAYER[m.face]
  // Clockwise seen from that face: for + faces that's -90° about +axis, for − faces +90°.
  const dir = layer > 0 ? -1 : 1
  const times = m.turn === 0 ? 1 : m.turn === 1 ? 3 : 2
  return st.map((s) => {
    if (Math.round(s.p[a]) !== layer) return s
    let p = s.p
    let n = s.n
    for (let t = 0; t < times; t++) {
      p = rot(p, a, dir)
      n = rot(n, a, dir)
    }
    return { ...s, p, n }
  })
}

/** Stickers visible on U, F and R, for an isometric drawing. */
export function visible(st: Sticker[]) {
  return st.filter((s) => s.n[1] === 1 || s.n[2] === 1 || s.n[0] === 1)
}
