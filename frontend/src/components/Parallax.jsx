import { useEffect, useRef } from 'react'

const SCALE = 1.06

// Image that drifts slowly against the scroll direction inside its clipped frame.
export default function Parallax({ src, alt, speed = 0.12, className = '', position = 'center' }) {
  const img = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const update = () => {
      raf = 0
      const el = img.current
      if (!el) return
      const r = el.parentElement.getBoundingClientRect()
      const limit = r.height * (SCALE - 1) / 2 // never drift further than the zoom margin, so no edge ever shows
      const offset = Math.max(-limit, Math.min(limit, (r.top + r.height / 2 - window.innerHeight / 2) * -speed))
      el.style.transform = `translate3d(0, ${offset}px, 0) scale(${SCALE})`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    update()
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf) }
  }, [speed])
  return (
    <div className={`relative overflow-hidden group ${className}`}>
      <img ref={img} src={src} alt={alt} fetchPriority="high" className="absolute inset-0 w-full h-full object-cover will-change-transform" style={{ transform: `scale(${SCALE})`, objectPosition: position }} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
    </div>
  )
}
