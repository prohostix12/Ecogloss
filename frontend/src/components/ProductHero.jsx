import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import BottleStage from './BottleStage.jsx'

const SWAP_EVERY = 9000 // ms each bottle stays in front

const SLIDES = [
  {
    id: 'utr', name: 'UTR', line: 'Professional results\nwith every wash.',
    text: 'Our pH-balanced formula is safe for all paint types and ceramic coatings.',
    back: 'radial-gradient(ellipse 62% 75% at 60% 48%, #ffffff 0%, #f1f3ed 48%, #dde2d5 100%)',
  },
  {
    id: 'clr', name: 'CLR', line: 'Bring back that\nshowroom glow with\nevery wash',
    text: 'Rich, luxurious lather, compatible with most pressure washers.',
    back: 'radial-gradient(ellipse 45% 60% at 60% 50%, rgba(255,255,255,.75) 0%, rgba(255,255,255,0) 100%), linear-gradient(180deg,#dcdbf5 0%,#ebe4de 30%,#c9ece6 58%,#d5e2f1 78%,#f5d8f1 100%)',
  },
]

export default function ProductHero() {
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  const [phase, setPhase] = useState('idle') // what the opened bottle is doing
  const [away, setAway] = useState(false) // the bottles are flying down to the product card
  const stage = useRef(null)
  const spilled = phase !== 'idle'

  // The bottles trade places on their own, but wait while one is being turned or has been opened
  useEffect(() => {
    if (hold || spilled || away || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => setI((n) => (n + 1) % SLIDES.length), SWAP_EVERY)
    return () => clearTimeout(t)
  }, [i, hold, spilled, away])

  return (
    <section className="relative [overflow-x:clip] -mt-14 lg:-mt-16 pt-14 lg:pt-16 flex flex-col lg:block lg:h-[clamp(600px,100svh,920px)]">
      {SLIDES.map((s, n) => (
        <div key={s.id} aria-hidden className="absolute inset-0 transition-opacity duration-[1200ms]" style={{ opacity: n === i ? 1 : 0, background: s.back }} />
      ))}

      {/* 3D stage */}
      <div className="relative h-[52svh] min-h-[360px] lg:absolute lg:inset-0 lg:h-auto"
        onPointerDown={() => setHold(true)} onPointerUp={() => setHold(false)} onPointerCancel={() => setHold(false)} onPointerLeave={() => setHold(false)}>
        <BottleStage active={SLIDES[i].id} controls={stage} onPhase={setPhase} onAway={setAway} onSelect={(id) => setI(SLIDES.findIndex((s) => s.id === id))} className="absolute inset-0" />
      </div>

      {/* Copy: clicks pass through to the bottles except on the controls */}
      <div className="relative page-x pb-10 pt-2 flex items-end justify-between gap-6 pointer-events-none lg:h-full lg:pb-14 lg:pt-0">
        <div className="grid lg:self-center max-w-[17rem] sm:max-w-md lg:max-w-[24rem] xl:max-w-[27rem]">
          {SLIDES.map((s, n) => (
            <div key={s.id} inert={n !== i} className={`[grid-area:1/1] transition-opacity ${n === i ? 'opacity-100 duration-300 delay-150' : 'opacity-0 duration-150'}`}>
              <p className="text-sm text-gray-600 mb-4">EcoGloss {s.name}, 500 ml</p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-light leading-[1.08] tracking-tight whitespace-pre">
                {s.line.split(/(?<=\s)/).map((w, k) => (
                  <span key={k}><span className={`inline-block ${n === i ? 'animate-word-in' : ''}`} style={{ animationDelay: `${0.12 + k * 0.06}s` }}>{w.trim()}</span>{w.endsWith('\n') ? '\n' : ' '}</span>
                ))}
              </h1>
              <p className="mt-5 text-gray-700 text-sm lg:text-base leading-relaxed max-w-sm">{s.text}</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 pointer-events-auto w-fit">
                <Link to="/products" className="btn">Shop now</Link>
                {/* Only after someone has clicked a cap and spilled the bottle */}
                {(phase === 'spilling' || phase === 'done') && (
                  <button type="button" onClick={() => stage.current?.reset()}
                    className="animate-fade-in text-sm font-medium underline underline-offset-4 decoration-black/30 hover:decoration-black transition-colors py-2">
                    Clean it up
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
