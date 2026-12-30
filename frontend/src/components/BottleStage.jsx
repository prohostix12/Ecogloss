import { useEffect, useRef, useState } from 'react'

// Hosts the 3D hero scene. three.js loads on its own, after the rest of the page.
// `controls` receives { reset } once the scene is running.
export default function BottleStage({ active, onSelect, onPhase, onAway, controls, fallback = '/product/2.jpg', className = '' }) {
  const host = useRef(null)
  const stage = useRef(null)
  const latest = useRef(active)
  const on = useRef({})
  on.current = { onSelect, onPhase, onAway }
  const [state, setState] = useState('loading')

  useEffect(() => {
    let gone = false
    // A fresh canvas per mount: a WebGL context can't be reused once released.
    const canvas = document.createElement('canvas')
    // As big as the window, so the bottles can leave the hero; lvh keeps it steady when a phone's toolbar hides
    canvas.className = 'absolute top-0 left-0 w-full h-[100lvh] pointer-events-none will-change-transform'
    host.current.append(canvas)
    import('../three/heroStage.js')
      .then(({ createHeroStage }) => {
        if (gone) return
        stage.current = createHeroStage(canvas, host.current, {
          active: latest.current,
          onSelect: (id) => on.current.onSelect?.(id),
          onPhase: (p) => on.current.onPhase?.(p),
          onAway: (a) => on.current.onAway?.(a),
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        })
        if (controls) controls.current = stage.current
        setState('ready')
      })
      .catch(() => !gone && setState('failed'))
    return () => {
      gone = true
      stage.current?.dispose()
      stage.current = null
      if (controls) controls.current = null
      on.current.onPhase?.('idle')
      canvas.remove()
    }
  }, [controls])

  useEffect(() => { latest.current = active; stage.current?.setActive(active) }, [active])

  return (
    <div className={className} role="img" aria-label="EcoGloss bottles in 3D">
      <div ref={host} className={`absolute inset-0 touch-pan-y cursor-grab active:cursor-grabbing transition-opacity duration-700 ${state === 'ready' ? 'opacity-100' : 'opacity-0'}`} />
      {state === 'failed' && (
        <img src={fallback} alt="" className="absolute inset-0 w-full h-full object-contain lg:object-right mix-blend-multiply"
          style={{ maskImage: 'radial-gradient(ellipse at center, #000 45%, transparent 72%)', WebkitMaskImage: 'radial-gradient(ellipse at center, #000 45%, transparent 72%)' }} />
      )}
    </div>
  )
}
