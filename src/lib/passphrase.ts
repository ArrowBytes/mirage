
/** Uniform random index below n (rejection sampling, no modulo bias). */
function randomBelow(n: number): number {
  const lim = Math.floor(0x1_0000_0000 / n) * n
  const b = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(b)
    if (b[0] < lim) return b[0] % n
  }
}

/** 5 EFF words ≈ 64.6 bits. */
export async function generatePassphrase(words = 5): Promise<string> {
  const { WORDS } = await import('../methods/words/codec')
  const pool = WORDS.filter((w) => !w.includes('-'))
  return Array.from({ length: words }, () => pool[randomBelow(pool.length)]).join('-')
}

export interface Strength {
  score: 0 | 1 | 2 | 3 | 4
  label: string
  hint?: string
}

let zx: Promise<(pw: string) => Strength> | null = null
export function loadStrength() {
  zx ??= (async () => {
    const [{ ZxcvbnFactory }, common, en] = await Promise.all([import('@zxcvbn-ts/core'), import('@zxcvbn-ts/language-common'), import('@zxcvbn-ts/language-en')])
    const z = new ZxcvbnFactory({ dictionary: { ...common.dictionary, ...en.dictionary }, graphs: common.adjacencyGraphs, translations: en.translations })
    const labels = ['Very weak', 'Weak', 'Okay', 'Strong', 'Very strong']
    return (pw: string): Strength => {
      const r = z.check(pw.slice(0, 128))
      return { score: r.score, label: labels[r.score], hint: r.feedback.warning || r.feedback.suggestions[0] || undefined }
    }
  })()
  return zx
}
