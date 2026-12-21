import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlayedMove } from './engine'
import { Piece } from './pieces'

interface Pc {
  id: number
  type: string
  color: 'w' | 'b'
  sq: string
  gone?: boolean
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'
const files = 'abcdefgh'

function initial(): Pc[] {
  const out: Pc[] = []
  let id = 0
  START.split('/').forEach((row, r) => {
    let c = 0
    for (const ch of row) {
      if (/\d/.test(ch)) c += +ch
      else {
        out.push({ id: id++, type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b', sq: files[c] + (8 - r) })
        c++
      }
    }
  })
  return out
}

function apply(pcs: Pc[], m: PlayedMove): Pc[] {
  const next = pcs.map((p) => ({ ...p }))
  const at = (sq: string) => next.find((p) => !p.gone && p.sq === sq)
  if (m.flags.includes('e')) {
    const cap = at(m.to[0] + m.from[1])
    if (cap) cap.gone = true
  } else {
    const cap = at(m.to)
    if (cap) cap.gone = true
  }
  const mover = at(m.from)
  if (mover) {
    mover.sq = m.to
    if (m.promotion) mover.type = m.promotion
  }
  if (m.flags.includes('k') || m.flags.includes('q')) {
    const rank = m.from[1]
    const [rf, rt] = m.flags.includes('k') ? ['h', 'f'] : ['a', 'd']
    const rook = at(rf + rank)
    if (rook) rook.sq = rt + rank
  }
  return next
}

/** Our board: milled graphite squares, chrome-silver and black pieces gliding. */
export function Board({ moves, upto, onMove, flipped = false }: { moves: PlayedMove[]; upto: number; onMove?: (m: PlayedMove, i: number) => void; flipped?: boolean }) {
  const states = useMemo(() => {
    const s = [initial()]
    for (const m of moves) s.push(apply(s[s.length - 1], m))
    return s
  }, [moves])
  const pcs = states[Math.min(upto, states.length - 1)]
  const last = upto > 0 ? moves[upto - 1] : null
  const prev = useRef(upto)
  const [spark, setSpark] = useState<{ sq: string; k: number } | null>(null)
  useEffect(() => {
    if (upto > prev.current && last) {
      onMove?.(last, upto - 1)
      if (last.captured) setSpark({ sq: last.to, k: upto })
    }
    prev.current = upto
  }, [upto, last, onMove])

  const pos = (sq: string) => {
    const f = files.indexOf(sq[0])
    const r = +sq[1] - 1
    return flipped ? { x: 7 - f, y: r } : { x: f, y: 7 - r }
  }
  const kingInCheck = last?.check ? pcs.find((p) => !p.gone && p.type === 'k' && p.color !== last.color) : null

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-[18px] p-[3%] panel">
      <div className="relative h-full w-full overflow-hidden rounded-[10px]">
        <div className="absolute inset-0 grid grid-cols-8 grid-rows-8">
          {Array.from({ length: 64 }, (_, i) => {
            const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1
            return <div key={i} className={dark ? 'bg-[linear-gradient(160deg,#25262c,#1a1b20)]' : 'bg-[linear-gradient(160deg,#3a3b43,#2e2f36)]'} />
          })}
        </div>
        {last && (
          <>
            {[last.from, last.to].map((sq) => {
              const p = pos(sq)
              return <div key={sq} className="absolute h-[12.5%] w-[12.5%] bg-irid-3/10 transition-all duration-150" style={{ left: `${p.x * 12.5}%`, top: `${p.y * 12.5}%` }} />
            })}
          </>
        )}
        {kingInCheck && (
          <div className="absolute h-[12.5%] w-[12.5%] animate-[pulse-ring_700ms_ease-out] rounded-full ring-2 ring-irid-1/70" style={{ left: `${pos(kingInCheck.sq).x * 12.5}%`, top: `${pos(kingInCheck.sq).y * 12.5}%` }} />
        )}
        {pcs.map((p) => {
          if (p.gone) return null
          const q = pos(p.sq)
          return (
            <div key={p.id} className="absolute h-[12.5%] w-[12.5%] p-[1.2%] transition-transform duration-[110ms] ease-out" style={{ transform: `translate(${q.x * 100}%, ${q.y * 100}%)` }}>
              <Piece type={p.type} color={p.color} />
            </div>
          )
        })}
        {spark && (
          <div key={spark.k} className="pointer-events-none absolute h-[12.5%] w-[12.5%] animate-[spark_420ms_ease-out_forwards] rounded-full bg-[radial-gradient(circle,rgba(255,179,90,.9),rgba(255,90,200,.4)_40%,transparent_70%)]" style={{ left: `${pos(spark.sq).x * 12.5}%`, top: `${pos(spark.sq).y * 12.5}%` }} />
        )}
      </div>
    </div>
  )
}
