import { LINES } from './codec'

/** Draws a hexagram from its six lines (bottom first). `shown` lines are drawn, the rest are faint. */
export function Hexagram({ v, shown = 6, size = 34 }: { v: number; shown?: number; size?: number }) {
  const lines = LINES[v]
  const h = size
  const w = size
  const lh = h / 11
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      {[...lines].map((bit, i) => {
        const y = h - (i * 2 + 1) * lh - lh / 2
        const on = i < shown
        const fill = on ? '#e4e6ec' : 'rgba(255,255,255,.06)'
        return bit === '1' ? (
          <rect key={i} x={0} y={y} width={w} height={lh} rx={lh / 3} fill={fill} />
        ) : (
          <g key={i}>
            <rect x={0} y={y} width={w * 0.42} height={lh} rx={lh / 3} fill={fill} />
            <rect x={w * 0.58} y={y} width={w * 0.42} height={lh} rx={lh / 3} fill={fill} />
          </g>
        )
      })}
    </svg>
  )
}
