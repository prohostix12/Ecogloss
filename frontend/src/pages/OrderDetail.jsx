import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import OrderItems from '../components/OrderItems.jsx'
import { ErrorBox, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api, money } from '../lib/api.js'
import { AccountShell, StatusBadge, orderDate } from './Account.jsx'

// One of the customer's orders: where it has got to, what's in it, what it cost and where it's going.

const STEPS = ['Order placed', 'Shipped', 'Delivered']
const reached = { shipped: 1, delivered: 2 }

function Tracker({ order }) {
  if (order.status === 'cancelled') {
    return <p className="bg-gray-100 border border-gray-200 text-gray-700 text-sm px-4 py-3">This order was cancelled. If you paid online, the money goes back to the way you paid.</p>
  }
  if (order.status === 'awaiting') {
    return <p className="bg-amber-50 border border-amber-200 text-amber-900 text-sm px-4 py-3">We're waiting for your payment to come through. The order goes ahead as soon as it does.</p>
  }
  const at = reached[order.status] ?? 0
  return (
    <ol className="grid grid-cols-3" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i <= at
        return (
          <li key={s} className="relative flex flex-col items-center text-center" aria-current={i === at ? 'step' : undefined}>
            {i > 0 && <span aria-hidden className={`absolute top-3.5 right-1/2 w-full h-0.5 ${done ? 'bg-accent-dark' : 'bg-gray-200'}`} />}
            <span className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs ${done ? 'bg-accent-dark text-white' : 'bg-white border-2 border-gray-200 text-gray-400'}`}>
              {done ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : i + 1}
            </span>
            <span className={`mt-2 text-xs sm:text-sm ${done ? 'text-black' : 'text-gray-400'}`}>{s}</span>
            {i === 0 && <span className="text-[11px] text-gray-500">{orderDate(order.created_at)}</span>}
          </li>
        )
      })}
    </ol>
  )
}

const Box = ({ title, children }) => (
  <div className="bg-white border border-gray-200 p-5">
    <p className="label mb-3">{title}</p>
    {children}
  </div>
)

function Order({ id }) {
  const { user } = useAuth()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setOrder(null); setError('')
    api(`/orders/${id}/`)
      .then((d) => alive && setOrder(d))
      .catch((e) => alive && setError(e.status === 404 ? 'We couldn’t find that order.' : e.message))
    return () => { alive = false }
  }, [id, user])

  return (
    <section>
      <Link to="/account" className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black mb-5">← All orders</Link>
      {error ? <ErrorBox>{error}</ErrorBox> : !order ? <Spinner /> : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-1">
            <h2 className="text-2xl lg:text-3xl font-light tracking-tight">Order #{order.id}</h2>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-gray-500 mb-7">Placed on {orderDate(order.created_at)}</p>

          <div className="bg-white border border-gray-200 px-5 py-6 mb-6"><Tracker order={order} /></div>

          <div className="grid lg:grid-cols-[1fr_300px] gap-6 items-start">
            <div className="bg-white border border-gray-200 px-5">
              <p className="label pt-5 pb-1">Items</p>
              <ul className="text-sm [&>li:last-child]:border-b-0"><OrderItems items={order.items} /></ul>
            </div>
            <div className="space-y-6">
              <Box title="Summary">
                <dl className="text-sm space-y-2.5">
                  <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd className="tabular-nums">{money(order.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt className="text-gray-600">Shipping</dt><dd className="tabular-nums">{Number(order.shipping) ? money(order.shipping) : 'Free'}</dd></div>
                  <div className="flex justify-between pt-2.5 border-t border-gray-200 text-base font-medium"><dt>Total</dt><dd className="tabular-nums">{money(order.total)}</dd></div>
                </dl>
                <p className="mt-4 pt-4 border-t border-gray-200 text-sm text-gray-600">
                  {order.payment_method === 'cod' ? 'Cash on delivery' : order.paid_at ? `Paid online on ${orderDate(order.paid_at)}` : 'Online payment'}
                </p>
              </Box>
              <Box title="Delivery address">
                <p className="text-sm text-gray-600 leading-relaxed">
                  <span className="text-black">{order.full_name}</span><br />{order.address}<br />
                  {[order.city, order.state].filter(Boolean).join(', ')} {order.postal_code}<br />{order.country}
                  {order.phone && <><br />{order.phone}</>}
                </p>
              </Box>
              <p className="text-sm text-gray-600">Need help with this order? <Link to="/contact" className="underline underline-offset-4 hover:text-accent-dark">Contact us</Link> and mention order #{order.id}.</p>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  return <AccountShell><Order id={id} /></AccountShell>
}
