import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import AuthCard from '../components/AuthCard.jsx'
import { PageHeader, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api, money } from '../lib/api.js'

function SignIn() {
  const navigate = useNavigate()
  const from = useLocation().state?.from || '/account'
  return (
    <div className="min-h-[calc(100vh-3.5rem)] lg:min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 pt-6 pb-10">
      <div className="w-full max-w-[760px] animate-fade-up"><AuthCard heading="h1" onDone={() => navigate(from, { replace: true })} /></div>
    </div>
  )
}

function Dashboard() {
  const { user, logout } = useAuth()
  const [orders, setOrders] = useState(null)
  useEffect(() => { api('/orders/').then(setOrders).catch(() => setOrders([])) }, [])

  return (
    <div>
      <PageHeader label="Account" title={`Hello, ${user.first_name || user.email}`} />
      <div className="page-x pb-20 lg:pb-28">
        <div className="flex items-center justify-between mb-6">
          <p className="label">Order history</p>
          <span className="flex items-center gap-6">{user.is_staff && <Link to="/admin" className="text-sm underline underline-offset-4 hover:text-accent-dark">Admin panel →</Link>}<button className="text-sm underline underline-offset-4 hover:text-accent-dark" onClick={logout}>Sign out</button></span>
        </div>
        {orders === null ? <Spinner /> : orders.length === 0 ? <p className="text-gray-600">You haven't placed any orders yet.</p> : (
          <ul className="border-t border-gray-300/60">
            {orders.map((o) => (
              <li key={o.id} className="py-6 border-b border-gray-300/60">
                <div className="flex flex-wrap justify-between gap-2 mb-3">
                  <p className="font-medium"><Link to={`/account/orders/${o.id}`} className="underline underline-offset-4 hover:text-accent-dark">Order #{o.id}</Link> <span className="ml-2 text-xs uppercase tracking-wider text-gray-500">{o.status}</span></p>
                  <p>{money(o.total)}</p>
                </div>
                <p className="text-sm text-gray-500 mb-2">{new Date(o.created_at).toLocaleDateString()}</p>
                <p className="text-sm text-gray-600">{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default function Account() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  return user ? <Dashboard /> : <SignIn />
}
