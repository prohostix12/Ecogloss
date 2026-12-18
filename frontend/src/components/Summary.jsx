import { money } from '../lib/api.js'
import { shippingFor, useSettings } from '../context/SettingsContext.jsx'

// Display-only estimate; the server computes the real shipping at checkout from the same settings.
export function useShipping(subtotal) {
  const s = useSettings()
  // How far the cart is from free shipping, while that's on and more items could still earn it
  const reachable = s.free_shipping && (s.free_shipping_upto == null || subtotal <= s.free_shipping_upto)
  return { shipping: subtotal ? shippingFor(s, subtotal) : 0, freeFrom: reachable ? s.free_shipping_over : null }
}

export function Summary({ subtotal, children }) {
  const { shipping } = useShipping(subtotal)
  return (
    <aside className="bg-white border border-gray-200 p-6 lg:p-8 h-fit">
      <p className="label mb-6">Order summary</p>
      <dl className="space-y-3 text-sm">
        <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd>{money(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-gray-600">Shipping</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></div>
        <div className="flex justify-between text-base font-medium border-t border-gray-200 pt-4 mt-4"><dt>Total</dt><dd>{money(subtotal + shipping)}</dd></div>
      </dl>
      {children}
    </aside>
  )
}
