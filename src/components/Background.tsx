/** Graphite ground, fine grain, two slow out-of-focus light pools, and the heat-haze filter. */
export function Background() {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="light-pool" style={{ width: '62vmax', height: '62vmax', left: '-18vmax', top: '-24vmax', background: 'radial-gradient(circle, rgba(255,90,200,.30), rgba(255,150,120,.10) 45%, transparent 70%)', animation: 'drift-a 46s ease-in-out infinite' }} />
        <div className="light-pool" style={{ width: '70vmax', height: '70vmax', right: '-26vmax', bottom: '-30vmax', background: 'radial-gradient(circle, rgba(90,216,255,.24), rgba(90,140,255,.08) 45%, transparent 70%)', animation: 'drift-b 58s ease-in-out infinite' }} />
      </div>
      <div aria-hidden="true" className="grain" />
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter id="mirage-haze" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence id="mirage-turb" type="fractalNoise" baseFrequency="0.006 0.045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap id="mirage-disp" in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </>
  )
}
