import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { ErrorBox, PageHeader, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api, money } from '../lib/api.js'

export default function OrderDetail() {
  const { id } = useParams()
  const { pathname } = useLocation()
  const { user, loading } = useAuth()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) return
    let alive = true
    setOrder(null); setError('')
    api(`/orders/${id}/`)
      .then((d) => alive && setOrder(d))
      .catch((e) => alive && setError(e.status === 404 ? 'We couldn’t find that order.' : e.message))
    return () => { alive = false }
  }, [id, user])

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/account" replace state={{ from: pathname }} />

  return (
    <div>
      <PageHeader label="Account" title={`Order #${id}`} />
      <div className="page-x pb-20 lg:pb-28 max-w-3xl">
        <Link to="/account" className="text-sm underline underline-offset-4 hover:text-accent-dark">← Order history</Link>
        {error ? <div className="mt-8"><ErrorBox>{error}</ErrorBox></div> : !order ? <Spinner /> : (
          <>
            <p className="mt-8 mb-6 text-sm text-gray-500">
              Placed {new Date(order.created_at).toLocaleDateString()} <span className="ml-2 uppercase tracking-wider">{order.status}</span>
            </p>
            <ul className="border-t border-gray-300/60 text-sm">
              {order.items.map((i) => <li key={i.name} className="flex justify-between gap-4 py-4 border-b border-gray-300/60"><span>{i.name} × {i.quantity}</span><span>{money(i.line_total)}</span></li>)}
              <li className="flex justify-between py-4 text-gray-600"><span>Shipping</span><span>{Number(order.shipping) ? money(order.shipping) : 'Free'}</span></li>
              <li className="flex justify-between py-4 font-medium text-base"><span>Total</span><span>{money(order.total)}</span></li>
            </ul>
            <p className="label mt-10 mb-3">Delivery address</p>
            <p className="text-sm text-gray-600 leading-relaxed">
              {order.full_name}<br />{order.address}<br />{[order.city, order.state].filter(Boolean).join(', ')} {order.postal_code}<br />{order.country}
              {order.phone && <><br />{order.phone}</>}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
