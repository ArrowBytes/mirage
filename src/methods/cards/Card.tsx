import { cardName, isRed, RANKS, SUITS } from './codec'

/** One playing card: a small satin plate with rank and suit. */
export function Card({ c, size = 'md', dim, className = '' }: { c: number; size?: 'sm' | 'md'; dim?: boolean; className?: string }) {
  const sm = size === 'sm'
  return (
    <span
      className={`relative inline-flex select-none flex-col justify-between rounded-[7px] border border-white/10 bg-[linear-gradient(160deg,#f3f1ec,#d9d6cf)] font-semibold shadow-[0_1px_0_rgba(255,255,255,.6)_inset,0_6px_14px_-6px_rgba(0,0,0,.7)] ${sm ? 'h-[46px] w-[33px] p-[3px] text-[11px]' : 'h-[58px] w-[42px] p-1 text-[13px]'} ${isRed(c) ? 'text-[#b2403a]' : 'text-[#1b1b20]'} ${dim ? 'opacity-30' : ''} ${className}`}
      aria-label={cardName(c)}
      role="img"
    >
      <span className="leading-none">{RANKS[c % 13]}</span>
      <span className={`self-end leading-none ${sm ? 'text-[15px]' : 'text-[19px]'}`}>{SUITS[(c / 13) | 0]}</span>
    </span>
  )
}

export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-[58px] w-[42px] rounded-[7px] border border-white/15 bg-[repeating-linear-gradient(45deg,#2a2a31_0_3px,#1c1c21_3px_6px)] shadow-[0_6px_14px_-6px_rgba(0,0,0,.7)] ${className}`}
      aria-hidden="true"
    />
  )
}
