import { useEffect, useRef, useState } from 'react'

// Fades children up once when they scroll into view.
export default function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !("IntersectionObserver" in window)) { setSeen(true); return }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.15 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ animationDelay: `${delay}ms` }} className={`${seen ? 'animate-fade-up' : 'opacity-0'} ${className}`}>
      {children}
    </div>
  )
}
