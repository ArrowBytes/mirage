/** Procedural pictures used as covers. Deterministic from a seed; pure, worker-safe. */

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Desert dunes at dusk: soft sky gradient, low sun, layered dune ridges. RGB. */
export function dunes(w: number, h: number, seed: number): Uint8Array {
  const r = rng(seed)
  const out = new Uint8Array(w * h * 3)
  const sunX = 0.25 + r() * 0.5
  const sunY = 0.42 + r() * 0.1
  const layers = Array.from({ length: 4 }, (_, i) => ({
    base: 0.55 + i * 0.11,
    a1: 0.04 + r() * 0.03, f1: 1.5 + r() * 2, p1: r() * 6.28,
    a2: 0.015 + r() * 0.01, f2: 5 + r() * 4, p2: r() * 6.28,
    tone: [mix(196, 70, i / 3), mix(120, 40, i / 3), mix(96, 38, i / 3)],
  }))
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w
      const d = Math.hypot((u - sunX) * (w / h), v - sunY)
      const glow = Math.exp(-d * 9) * 0.9 + (d < 0.035 ? 1 : 0)
      const t = smooth(Math.min(1, v / 0.6))
      let R = mix(40, 236, t) + glow * 200
      let G = mix(36, 150, t) + glow * 150
      let B = mix(72, 120, t) + glow * 90
      for (const L of layers) {
        const ridge = L.base + L.a1 * Math.sin(u * L.f1 * 6.28 + L.p1) + L.a2 * Math.sin(u * L.f2 * 6.28 + L.p2)
        if (v > ridge) {
          const shade = 1 - Math.min(0.5, (v - ridge) * 1.4)
          const lit = 0.75 + 0.25 * Math.sin(u * L.f1 * 6.28 + L.p1 + 1.2)
          R = L.tone[0] * shade * lit
          G = L.tone[1] * shade * lit
          B = L.tone[2] * shade * lit
        }
      }
      const o = (y * w + x) * 3
      out[o] = Math.min(255, R)
      out[o + 1] = Math.min(255, G)
      out[o + 2] = Math.min(255, B)
    }
  }
  return out
}

/** Flowing interference bands in graphite and oil-slick colours. RGB. */
export function flow(w: number, h: number, seed: number): Uint8Array {
  const r = rng(seed)
  const waves = Array.from({ length: 5 }, () => ({ fx: (r() - 0.5) * 9, fy: (r() - 0.5) * 9, p: r() * 6.28, a: 0.5 + r() }))
  const out = new Uint8Array(w * h * 3)
  const pal = [[13, 13, 16], [60, 58, 70], [255, 90, 200], [255, 179, 90], [90, 216, 255], [236, 238, 242]]
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w
      let s = 0
      for (const q of waves) s += q.a * Math.sin(u * q.fx * 3.14 + v * q.fy * 3.14 + q.p + Math.sin(v * 4 + q.p) * 1.5)
      const t = (Math.sin(s * 1.7) + 1) / 2
      const k = t * (pal.length - 1)
      const i = Math.min(pal.length - 2, k | 0)
      const f = smooth(k - i)
      const o = (y * w + x) * 3
      for (let c = 0; c < 3; c++) out[o + c] = mix(pal[i][c], pal[i + 1][c], f)
    }
  }
  return out
}
