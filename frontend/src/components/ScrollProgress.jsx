import { useEffect, useRef } from 'react'

// Thin lime reading-progress line along the bottom edge of the nav.
export default function ScrollProgress() {
  const ref = useRef(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (ref.current) ref.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])
  return <div ref={ref} aria-hidden className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-accent origin-left" style={{ transform: 'scaleX(0)' }} />
}
