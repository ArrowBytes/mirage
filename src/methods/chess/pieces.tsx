/** Mirage's own chess set: simple machined silhouettes on a 45 grid. */
const P: Record<string, string> = {
  p: 'M22.5 9a5 5 0 0 1 3.2 8.8c2.4 1.3 3.8 3.6 3.8 6.2h-2.3c.8 3 3.3 5.3 5.3 9.5H12.5c2-4.2 4.5-6.5 5.3-9.5H15.5c0-2.6 1.4-4.9 3.8-6.2A5 5 0 0 1 22.5 9z',
  r: 'M12 10h4v3h3v-3h7v3h3v-3h4v7l-3 2v9l3 3v4H12v-4l3-3v-9l-3-2z',
  n: 'M14 35.5c.5-5 3-8 6.5-10.5-3 .3-5.3 1.4-7 3l-1.8-3.6c1.8-4.6 5-8.4 8.8-11.4L20 9.5l3.2 2.3c5.6.3 10.3 5 10.6 12.6.2 4.5-.6 8-1.3 11.1z',
  b: 'M22.5 7.5a2.3 2.3 0 0 1 1.6 4c3.7 2.6 6.4 6.5 6.4 10.8 0 3.1-1.6 5.3-3.8 6.6l3.3 6.6h-15l3.3-6.6c-2.2-1.3-3.8-3.5-3.8-6.6 0-4.3 2.7-8.2 6.4-10.8a2.3 2.3 0 0 1 1.6-4zm1.6 9.2-3.2 6',
  q: 'M9 14.5a2.2 2.2 0 1 1 2.6 2.1l3.6 9.4 3-11.7a2.2 2.2 0 1 1 2.6 0l1.7 11.2 1.7-11.2a2.2 2.2 0 1 1 2.6 0l3 11.7 3.6-9.4a2.2 2.2 0 1 1 2.6-2.1L33 31.5l1.5 4h-24l1.5-4z',
  k: 'M21.3 6.5h2.4v3h3v2.4h-3v3.3c5.6.6 9.8 3.6 9.8 8.1 0 3.3-2 6-4.5 8.2l1.5 4h-16l1.5-4c-2.5-2.2-4.5-4.9-4.5-8.2 0-4.5 4.2-7.5 9.8-8.1v-3.3h-3V9.5h3z',
}

export function Piece({ type, color }: { type: string; color: 'w' | 'b' }) {
  const light = color === 'w'
  return (
    <svg viewBox="0 0 45 45" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`pc-${color}`} x1="0" y1="0" x2="0" y2="1">
          {light ? (
            <>
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".55" stopColor="#c9ccd4" />
              <stop offset="1" stopColor="#8d919b" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#4a4c55" />
              <stop offset=".6" stopColor="#1d1e23" />
              <stop offset="1" stopColor="#0c0c0f" />
            </>
          )}
        </linearGradient>
      </defs>
      <path d={P[type]} fill={`url(#pc-${color})`} stroke={light ? '#3b3e47' : '#8d919b'} strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  )
}
