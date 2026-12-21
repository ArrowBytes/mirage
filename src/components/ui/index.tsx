import { Dialog as D, Popover as Pop, Switch as Sw, ToggleGroup as TG, Tooltip as Tip } from 'radix-ui'
import { Check, HelpCircle, TriangleAlert, X } from 'lucide-react'
import { type ReactNode, useCallback, useRef } from 'react'
import type { Compat } from '../../methods/types'
import { play } from '../../sound'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

/** Chrome primary button whose highlight follows the pointer. */
export function ChromeButton({ children, className, onClick, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const ref = useRef<HTMLButtonElement>(null)
  const move = useCallback((e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect()
    ref.current!.style.setProperty('--mx', `${((e.clientX - b.left) / b.width) * 100}%`)
  }, [])
  return (
    <button
      ref={ref}
      onPointerMove={move}
      onClick={(e) => {
        play('tap')
        onClick?.(e)
      }}
      className={cx('btn btn-chrome', className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function MetalButton({ children, className, onClick, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      onClick={(e) => {
        play('tap', 0.3)
        onClick?.(e)
      }}
      className={cx('btn btn-metal', className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Recessed track, chrome thumb that catches the light as it slides. */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Sw.Root
      checked={checked}
      onCheckedChange={(v) => {
        play('tap', v ? 0.8 : 0.2)
        onChange(v)
      }}
      aria-label={label}
      className="well relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 data-[state=checked]:shadow-[inset_0_2px_4px_rgba(0,0,0,.7),0_0_0_1px_rgba(90,216,255,.25)]"
    >
      <Sw.Thumb className="block h-6 w-6 rounded-full transition-[transform,background-position] duration-200 ease-[var(--ease-spring)] [background:linear-gradient(160deg,#fbfcfe,#aeb2bc_45%,#5f636d_60%,#d8dbe2)] [background-size:100%_200%] [background-position:0_0] shadow-[inset_0_1px_0_#fff,0_2px_4px_rgba(0,0,0,.6)] data-[state=checked]:translate-x-5 data-[state=checked]:[background-position:0_100%]" />
    </Sw.Root>
  )
}

/** Milled segmented control. */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; hint?: string }[]; label: string }) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => {
        if (v) {
          play('select')
          onChange(v as T)
        }
      }}
      aria-label={label}
      className="well inline-flex w-full flex-wrap gap-1 p-1 sm:w-auto"
    >
      {options.map((o) => (
        <TG.Item
          key={o.value}
          value={o.value}
          title={o.hint}
          className="group relative min-h-11 flex-1 rounded-[11px] px-4 text-[14px] font-medium text-text-2 transition-colors hover:text-text data-[state=on]:text-text data-[state=on]:[background:linear-gradient(180deg,#34343c,#1f1f25)] data-[state=on]:shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_2px_6px_rgba(0,0,0,.6)] sm:flex-none"
        >
          {o.label}
          <span className="irid-line absolute inset-x-4 bottom-1.5 opacity-0 transition-opacity group-data-[state=on]:opacity-80" />
        </TG.Item>
      ))}
    </TG.Root>
  )
}

export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <Tip.Provider delayDuration={200}>
      <Tip.Root>
        <Tip.Trigger asChild>{children}</Tip.Trigger>
        <Tip.Portal>
          <Tip.Content sideOffset={6} className="panel z-50 max-w-[260px] rounded-[12px] px-3 py-2 text-[13px] leading-snug text-text">
            {content}
          </Tip.Content>
        </Tip.Portal>
      </Tip.Root>
    </Tip.Provider>
  )
}

/** Small "What's this?" popover for technical terms. */
export function WhatsThis({ term, children }: { term: string; children: ReactNode }) {
  return (
    <Pop.Root>
      <Pop.Trigger className="inline-flex min-h-8 items-center gap-1 rounded-full px-1 text-[12.5px] text-text-2 underline decoration-white/15 underline-offset-4 hover:text-text" aria-label={`What's ${term}?`}>
        <HelpCircle size={13} strokeWidth={1.75} aria-hidden="true" /> What’s this?
      </Pop.Trigger>
      <Pop.Portal>
        <Pop.Content sideOffset={6} collisionPadding={12} className="panel z-50 max-w-[300px] rounded-[14px] p-4 text-[13.5px] leading-relaxed text-text">
          <p className="mb-1 font-semibold">{term}</p>
          <div className="text-text-2">{children}</div>
          <Pop.Arrow className="fill-[#1d1d22]" />
        </Pop.Content>
      </Pop.Portal>
    </Pop.Root>
  )
}

const BADGE = {
  ok: { icon: Check, label: 'Works', cls: 'text-ok' },
  'document-only': { icon: TriangleAlert, label: 'Only as document', cls: 'text-amber' },
  breaks: { icon: X, label: 'Will break', cls: 'text-danger' },
} as const

export function CompatBadge({ platform, compat }: { platform: string; compat: Compat }) {
  const b = BADGE[compat.level]
  const I = b.icon
  return (
    <Tooltip content={compat.why}>
      <span tabIndex={0} className="inline-flex min-h-7 cursor-default items-center gap-1.5 rounded-full bg-white/[.035] px-2.5 text-[12px] text-text-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
        <I size={12} strokeWidth={2.2} className={b.cls} aria-hidden="true" />
        <span>{platform}</span>
        <span className="sr-only">: {b.label}. {compat.why}</span>
      </span>
    </Tooltip>
  )
}

/** Chrome progress bar with an iridescent fill. Always real progress. */
export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div className="well h-2.5 w-full overflow-hidden rounded-full p-[2px]" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-200 ease-out [background:linear-gradient(90deg,#d8dbe2,#8d919b_40%,#f4f5f8_55%,#9ea2ac)]" style={{ width: `${pct}%` }}>
        <div className="h-full w-full rounded-full opacity-70 mix-blend-color [background:var(--irid)]" />
      </div>
    </div>
  )
}

export function Sheet({ open, onOpenChange, title, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/60 data-[state=open]:animate-[fade-in_200ms]" />
        <D.Content className="panel fixed inset-x-3 bottom-3 top-[6vh] z-50 mx-auto flex max-w-[980px] flex-col rounded-[28px] p-5 outline-none data-[state=open]:animate-[rise_280ms_var(--ease-spring)] sm:inset-x-6 sm:p-8">
          <div className="mb-5 flex items-center justify-between gap-4">
            <D.Title className="text-[20px] font-semibold">{title}</D.Title>
            <D.Close className="btn btn-ghost" aria-label="Close">
              <X size={18} />
            </D.Close>
          </div>
          <D.Description className="sr-only">{title}</D.Description>
          <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-[13px] text-text-2">{children}</p>
}
