export function looksLikePgn(text: string): boolean {
  return /\b1\.\s*(?:[a-h][1-8]|[NBRQK][a-h1-8x]|O-O)/.test(text) || /^\[Event /m.test(text)
}
