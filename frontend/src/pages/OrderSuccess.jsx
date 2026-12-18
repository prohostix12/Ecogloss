import { Link, Navigate, useLocation } from 'react-router-dom'
import { money } from '../lib/api.js'

export default function OrderSuccess() {
  const order = useLocation().state?.order
  if (!order) return <Navigate to="/" replace />
  return (
    <div className="page-x py-20 lg:py-28 max-w-3xl">
      <p className="label mb-4">Thank you</p>
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-light mb-6">Order #{order.id} confirmed.</h1>
      <p className="text-gray-600 mb-10">Confirmation for {order.email}. Your order will be delivered to {[order.address, order.city, order.state].filter(Boolean).join(', ')} {order.postal_code}.</p>
      <ul className="border-t border-gray-300/60 text-sm">
        {order.items.map((i) => <li key={i.name} className="flex justify-between py-4 border-b border-gray-300/60"><span>{i.name} × {i.quantity}</span><span>{money(i.line_total)}</span></li>)}
        <li className="flex justify-between py-4 text-gray-600"><span>Shipping</span><span>{Number(order.shipping) ? money(order.shipping) : 'Free'}</span></li>
        <li className="flex justify-between py-4 font-medium text-base"><span>Total</span><span>{money(order.total)}</span></li>
      </ul>
      <p className="mt-6 text-sm text-gray-600">{order.paid_at ? 'Paid online. Thank you.' : `Cash on delivery. Please keep ${money(order.total)} ready when your order arrives.`}</p>
      <Link to="/products" className="btn mt-10">Continue shopping</Link>
    </div>
  )
}
