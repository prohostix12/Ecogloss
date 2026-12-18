import { Link } from 'react-router-dom'
import CartGone from '../components/CartGone.jsx'
import { EmptyState, PageHeader } from '../components/ui.jsx'
import { useCart, useCartCheck } from '../context/CartContext.jsx'
import { money } from '../lib/api.js'
import { Summary } from '../components/Summary.jsx'

export default function Cart() {
  const { lines, subtotal, setQty, remove } = useCart()
  useCartCheck()
  const gone = lines.some((l) => l.unavailable)
  if (!lines.length) return <><PageHeader title="Your cart" /><EmptyState title="Your cart is empty." /></>
  if (lines.every((l) => l.unavailable)) return <CartGone />

  return (
    <div>
      <PageHeader title="Your cart" />
      <div className="page-x pb-20 lg:pb-28 grid lg:grid-cols-[1fr_380px] gap-10 lg:gap-16">
        <ul className="border-t border-gray-300/60">
          {lines.map((l) => (
            <li key={l.id} className="flex gap-4 sm:gap-6 py-6 border-b border-gray-300/60">
              <Link to={`/products/${l.slug}`} className="w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0 bg-white overflow-hidden"><img src={l.image} alt={l.name} className="w-full h-full object-cover" /></Link>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link to={`/products/${l.slug}`} className="text-base lg:text-lg hover:text-accent-dark">{l.name}</Link>
                    <p className="text-sm text-gray-500">{l.size}</p>
                  </div>
                  <p className="text-base whitespace-nowrap">{l.unavailable ? <span className="text-sm text-red-600">No longer available</span> : money(l.price * l.quantity)}</p>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className={`flex items-center border border-gray-300 bg-white ${l.unavailable ? 'invisible' : ''}`} role="group" aria-label={`Quantity of ${l.name}`}>
                    <button className="w-9 h-9 hover:bg-gray-100" aria-label="Decrease" onClick={() => setQty(l.id, l.quantity - 1)}>−</button>
                    <span className="w-9 text-center text-sm">{l.quantity}</span>
                    <button className="w-9 h-9 hover:bg-gray-100" aria-label="Increase" onClick={() => setQty(l.id, l.quantity + 1)}>+</button>
                  </div>
                  <button className="text-sm text-gray-500 underline underline-offset-4 hover:text-black" onClick={() => remove(l.id)}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <Summary subtotal={subtotal}>
          {gone ? <p className="mt-8 text-sm text-red-600">Remove the items that are no longer available to check out.</p> : <Link to="/checkout" className="btn w-full mt-8">Checkout</Link>}
          <Link to="/products" className="block text-center text-sm underline underline-offset-4 mt-5 hover:text-accent-dark">Continue shopping</Link>
        </Summary>
      </div>
    </div>
  )
}
