// "Fly to cart": a tiny product thumbnail lifts off the clicked button, arcs across the page and
// drops into the nav cart icon, then calls onLand (immediately if the motion should be skipped).
const SIZE = 46

export default function flyToCart(fromEl, imageUrl, onLand = () => {}) {
  const target = document.querySelector('#cart-button')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!imageUrl || !fromEl || !target || reduce || !fromEl.animate) return onLand()

  const a = fromEl.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const sx = a.left + a.width / 2 - SIZE / 2
  const sy = a.top + a.height / 2 - SIZE / 2
  const dx = b.left + b.width / 2 - SIZE / 2 - sx
  const dy = b.top + b.height / 2 - SIZE / 2 - sy
  const lift = Math.min(160, Math.max(70, Math.abs(dx) * 0.25 + 60))

  // Zoomed crop of the product, feathered at the edges and multiplied into the page so the studio
  // backdrop melts away and only the bottle reads.
  const el = document.createElement('div')
  Object.assign(el.style, {
    position: 'fixed', left: `${sx}px`, top: `${sy}px`, width: `${SIZE}px`, height: `${SIZE}px`,
    backgroundImage: `url("${imageUrl}")`, backgroundSize: '230%', backgroundPosition: 'center',
    mixBlendMode: 'multiply', pointerEvents: 'none', zIndex: 9999, willChange: 'transform, opacity',
    WebkitMaskImage: 'radial-gradient(circle, #000 52%, transparent 72%)',
    maskImage: 'radial-gradient(circle, #000 52%, transparent 72%)',
    filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.25))',
  })
  document.body.appendChild(el)

  const steps = 16
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const y = dy * t - 4 * lift * t * (1 - t) // parabola: rises, then falls into the cart
    return {
      transform: `translate(${dx * t}px, ${y}px) scale(${1 - 0.65 * t}) rotate(${t * 28}deg)`,
      opacity: t > 0.9 ? 1 - (t - 0.9) * 6 : 1,
    }
  })

  {
    const anim = el.animate(frames, { duration: 850, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' })
    anim.onfinish = anim.oncancel = () => {
      el.remove()
      target.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(.95)' }, { transform: 'scale(1)' }],
        { duration: 420, easing: 'ease-out' },
      )
      onLand()
    }
  }
}
