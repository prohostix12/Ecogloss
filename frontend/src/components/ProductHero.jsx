import { useEffect, useRef, useState } from 'react'
import { useContent } from '../context/ContentContext.jsx'
import BottleStage from './BottleStage.jsx'
import { SmartLink } from './RichText.jsx'

// One per product in the 3D carousel, in the order of GROUPS in three/heroStage.js.
// The words come from Admin → Website content → Home: top banner.
const SLIDES = [
  { id: 'utr-clr', back: 'radial-gradient(ellipse 62% 75% at 60% 48%, #ffffff 0%, #f1f3ed 48%, #dde2d5 100%)' },
  { id: 'pro', back: 'radial-gradient(ellipse 62% 75% at 60% 48%, #ffffff 0%, #f1f6e8 48%, #dbe7c8 100%)' },
  { id: 'premium', back: 'radial-gradient(ellipse 62% 75% at 60% 48%, #ffffff 0%, #edf3ee 48%, #cfe0d3 100%)' },
]

export default function ProductHero() {
  const c = useContent('hero')
  const copy = (n) => c.slides[n] || {}
  const every = Math.min(30, Math.max(2, Number(c.seconds) || 3)) * 1000 // ms each product stays
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  const [phase, setPhase] = useState('idle') // what the opened bottle is doing
  const [away, setAway] = useState(false) // the bottles are flying down to the product card
  const stage = useRef(null)
  const spilled = phase !== 'idle'

  // The products take turns on their own, but wait while a bottle is being turned or has been opened
  useEffect(() => {
    if (hold || spilled || away || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => setI((n) => (n + 1) % SLIDES.length), every)
    return () => clearTimeout(t)
  }, [i, hold, spilled, away, every])

  return (
    <section className="relative [overflow-x:clip] -mt-14 lg:-mt-16 pt-14 lg:pt-16 flex flex-col lg:block lg:h-[clamp(600px,100svh,920px)]">
      {SLIDES.map((s, n) => (
        <div key={s.id} aria-hidden className="absolute inset-0 transition-opacity duration-[1200ms]" style={{ opacity: n === i ? 1 : 0, background: s.back }} />
      ))}

      {/* 3D stage */}
      <div className="relative h-[52svh] min-h-[360px] lg:absolute lg:inset-0 lg:h-auto"
        onPointerDown={() => setHold(true)} onPointerUp={() => setHold(false)} onPointerCancel={() => setHold(false)} onPointerLeave={() => setHold(false)}>
        <BottleStage active={i} controls={stage} onPhase={setPhase} onAway={setAway} onSelect={setI} fallback={c.fallback_image} className="absolute inset-0" />
      </div>

      {/* Copy: clicks pass through to the bottles except on the controls */}
      <div className="relative page-x pb-10 pt-2 flex items-end justify-between gap-6 pointer-events-none lg:h-full lg:pb-14 lg:pt-0">
        <div className="grid lg:self-center lg:translate-y-6 max-w-[17rem] sm:max-w-md lg:max-w-[24rem] xl:max-w-[27rem]">
          {SLIDES.map((s, n) => (
            <div key={s.id} inert={n !== i} className={`[grid-area:1/1] transition-opacity ${n === i ? 'opacity-100 duration-300 delay-150' : 'opacity-0 duration-150'}`}>
              <p className="text-sm text-gray-600 mb-4">{copy(n).label}</p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-light leading-[1.08] tracking-tight whitespace-pre">
                {(copy(n).headline || '').split(/(?<=\s)/).map((w, k) => (
                  <span key={k}><span className={`inline-block ${n === i ? 'animate-word-in' : ''}`} style={{ animationDelay: `${0.12 + k * 0.06}s` }}>{w.trim()}</span>{w.endsWith('\n') ? '\n' : ' '}</span>
                ))}
              </h1>
              <p className="mt-5 text-gray-700 text-sm lg:text-base leading-relaxed max-w-sm">{copy(n).text}</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 pointer-events-auto w-fit">
                {c.button_label && <SmartLink to={copy(n).link || '/products'} className="btn">{c.button_label}</SmartLink>}
                {/* Only after someone has clicked a cap and spilled the bottle */}
                {(phase === 'spilling' || phase === 'done') && (
                  <button type="button" onClick={() => stage.current?.reset()}
                    className="animate-fade-in text-sm font-medium underline underline-offset-4 decoration-black/30 hover:decoration-black transition-colors py-2">
                    {c.reset_label}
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
