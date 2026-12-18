import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { money } from '../lib/api.js'
import { useShipping } from './Summary.jsx'
import { CloseIcon } from './Icons.jsx'

// Slide-in mini cart, with a free-shipping progress meter while the admin offers free shipping.
export default function CartDrawer() {
  const { open, setOpen, lines, subtotal, setQty, remove } = useCart()
  const { pathname } = useLocation()
  const { freeFrom } = useShipping(subtotal)
  useEffect(() => { setOpen(false) }, [pathname, setOpen])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, setOpen])
  if (!open) return null

  const gone = lines.filter((l) => l.unavailable)
  const allGone = gone.length === lines.length
  const remaining = Math.max(0, (freeFrom ?? 0) - subtotal)
  const pct = freeFrom > 0 ? Math.min(100, (subtotal / freeFrom) * 100) : 100

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-fade-in cursor-default" aria-label="Close cart" onClick={() => setOpen(false)} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-canvas shadow-2xl flex flex-col animate-slide-in">
        <div className="flex items-center justify-between px-6 h-16 lg:h-20 border-b border-gray-200">
          <p className="text-lg font-light">Your cart</p>
          <button onClick={() => setOpen(false)} aria-label="Close" className="p-2 -mr-2 hover:text-accent-dark"><CloseIcon /></button>
        </div>

        {freeFrom != null && lines.length > 0 && !(gone.length && allGone) && <div className="px-6 py-5 bg-white border-b border-gray-200">
          <p className="text-xs text-gray-600 mb-3">
            {remaining > 0 ? <>You're <b className="font-medium text-black">{money(remaining)}</b> away from free shipping</> : <b className="font-medium text-black">You've unlocked free shipping ✓</b>}
          </p>
          <div className="h-1 bg-gray-200 overflow-hidden"><div className="h-full bg-accent transition-all duration-700" style={{ width: `${pct}%` }} /></div>
        </div>}

        {lines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 text-center px-6">
            <p className="font-light text-xl">Your cart is empty.</p>
            <Link to="/products" className="btn">Shop products</Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-6">
              {lines.map((l) => (
                <li key={l.id} className="flex gap-4 py-5 border-b border-gray-200">
                  <img src={l.image} alt={l.name} className={`w-20 h-20 object-cover bg-white ${l.unavailable ? 'opacity-50' : ''}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-3"><p className="text-sm">{l.name}</p><p className={`text-sm whitespace-nowrap ${l.unavailable ? 'text-red-600' : ''}`}>{l.unavailable ? 'No longer available' : money(l.price * l.quantity)}</p></div>
                    <p className="text-xs text-gray-500 mb-3">{l.size}</p>
                    <div className="flex items-center justify-between">
                      <div className={`flex items-center border border-gray-300 bg-white text-sm ${l.unavailable ? 'invisible' : ''}`}>
                        <button className="w-8 h-8 hover:bg-gray-100" aria-label="Decrease" onClick={() => setQty(l.id, l.quantity - 1)}>−</button>
                        <span className="w-8 text-center">{l.quantity}</span>
                        <button className="w-8 h-8 hover:bg-gray-100" aria-label="Increase" onClick={() => setQty(l.id, l.quantity + 1)}>+</button>
                      </div>
                      <button className="text-xs text-gray-500 underline underline-offset-4 hover:text-black" onClick={() => remove(l.id)}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="p-6 border-t border-gray-200 bg-white">
              <div className="flex justify-between mb-5"><span className="text-gray-600 text-sm">Subtotal</span><span className="font-medium">{money(subtotal)}</span></div>
              {gone.length > 0 ? (
                <>
                  <p className="text-sm text-gray-600 mb-4">{allGone ? 'These products are no longer sold.' : 'Some products are no longer sold. Remove them to check out.'}</p>
                  <button type="button" className="btn w-full" onClick={() => gone.forEach((l) => remove(l.id))}>{allGone ? 'Clear cart' : 'Remove unavailable items'}</button>
                </>
              ) : <Link to="/checkout" className="btn w-full">Checkout</Link>}
              <Link to="/cart" className="block text-center text-sm underline underline-offset-4 mt-4 hover:text-accent-dark">View full cart</Link>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
