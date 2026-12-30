import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthCard from '../components/AuthCard.jsx'
import { ErrorBox, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api, money } from '../lib/api.js'

// The customer's account: their orders, their details and their password, with a menu down the side.
// Signed out, /account is the sign-in page.

const icon = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
const ICONS = {
  orders: <svg {...icon}><path d="M6 2l-2 4v14h16V6l-2-4zM4 6h16M9 10a3 3 0 006 0" /></svg>,
  details: <svg {...icon}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></svg>,
  password: <svg {...icon}><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 018 0v3" /></svg>,
  admin: <svg {...icon}><path d="M4 4h16v16H4zM4 9h16M9 9v11" /></svg>,
  out: <svg {...icon}><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /></svg>,
}

/* ---------- order status, as customers see it ---------- */

const STATUS = {
  awaiting: ['Awaiting payment', 'bg-amber-100 text-amber-800'],
  pending: ['Processing', 'bg-sky-100 text-sky-800'],
  paid: ['Paid', 'bg-sky-100 text-sky-800'],
  shipped: ['Shipped', 'bg-indigo-100 text-indigo-800'],
  delivered: ['Delivered', 'bg-green-100 text-green-800'],
  cancelled: ['Cancelled', 'bg-gray-200 text-gray-600'],
}

export function StatusBadge({ status }) {
  const [text, tone] = STATUS[status] || [status, 'bg-gray-200 text-gray-600']
  return <span className={`inline-flex items-center text-[11px] font-medium uppercase tracking-wider px-2.5 py-1 rounded-full ${tone}`}>{text}</span>
}

export const orderDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/* ---------- the page around every section ---------- */

export function AccountShell({ children }) {
  const { user, loading, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/account" replace state={{ from: pathname }} />

  const name = [user.first_name, user.last_name].filter(Boolean).join(' ')
  const initials = (name || user.email).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const items = [
    ['/account', 'Orders', 'orders', (p) => p === '/account' || p.startsWith('/account/orders')],
    ['/account/details', 'Account details', 'details'],
    ['/account/password', 'Password', 'password'],
    ...(user.is_staff ? [['/admin', 'Admin panel', 'admin']] : []),
  ]
  const link = (active) => `flex items-center gap-3 whitespace-nowrap px-4 py-3 text-sm transition-colors border-b-2 -mb-px lg:mb-0 lg:border-b-0 lg:border-l-2 ${active ? 'border-black lg:bg-white text-black font-medium' : 'border-transparent text-gray-600 hover:text-black lg:hover:bg-white/60'}`

  return (
    <div className="page-x pt-6 lg:pt-10 pb-20 lg:pb-28">
      <header className="flex items-center gap-4 lg:gap-5 mb-8 lg:mb-12">
        <span aria-hidden className="flex-shrink-0 w-14 h-14 lg:w-16 lg:h-16 rounded-full bg-black text-white text-lg lg:text-xl font-light flex items-center justify-center">{initials}</span>
        <div className="min-w-0">
          <p className="label">My account</p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-light tracking-tight truncate">Hello, {user.first_name || user.email}</h1>
          <p className="text-sm text-gray-500 truncate">{user.email}</p>
        </div>
      </header>

      <div className="grid lg:grid-cols-[230px_1fr] gap-6 lg:gap-12 items-start">
        <nav aria-label="Account" className="lg:sticky lg:top-24 -mx-6 px-6 lg:mx-0 lg:px-0 overflow-x-auto [scrollbar-width:none]">
          <ul className="flex lg:flex-col gap-1 lg:gap-0.5 border-b lg:border-b-0 border-gray-200">
            {items.map(([to, label, key, match]) => (
              <li key={to}>
                <NavLink to={to} end className={({ isActive }) => link(match ? match(pathname) : isActive)}>{ICONS[key]}{label}</NavLink>
              </li>
            ))}
            <li className="lg:mt-3 lg:pt-3 lg:border-t lg:border-gray-200">
              <button type="button" onClick={() => { logout(); navigate('/') }} className={link(false)}>{ICONS.out}Sign out</button>
            </li>
          </ul>
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}

const SectionTitle = ({ title, text, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h2 className="text-2xl lg:text-3xl font-light tracking-tight">{title}</h2>
      {text && <p className="mt-1 text-sm text-gray-500">{text}</p>}
    </div>
    {action}
  </div>
)

/* ---------- orders ---------- */

function Thumbs({ items }) {
  const shown = items.slice(0, 4)
  return (
    <div className="flex items-center gap-2">
      {shown.map((i, k) => (
        <span key={k} title={`${i.name} × ${i.quantity}`} className="relative w-14 h-14 sm:w-16 sm:h-16 bg-canvas border border-gray-200 flex items-center justify-center overflow-hidden">
          {i.image ? <img src={i.image} alt="" loading="lazy" className="w-full h-full object-contain p-1" /> : <img src="/logo.svg" alt="" className="w-3/5 opacity-25" />}
          {i.quantity > 1 && <span className="absolute bottom-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-black text-white text-[10px] flex items-center justify-center">{i.quantity}</span>}
        </span>
      ))}
      {items.length > 4 && <span className="w-14 h-14 sm:w-16 sm:h-16 border border-dashed border-gray-300 text-sm text-gray-500 flex items-center justify-center">+{items.length - 4}</span>}
    </div>
  )
}

function Orders() {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api('/orders/').then(setOrders).catch((e) => { setError(e.message); setOrders([]) }) }, [])

  if (orders === null) return <Spinner />
  return (
    <section>
      <SectionTitle title="Orders" text={orders.length ? `${orders.length} ${orders.length === 1 ? 'order' : 'orders'}, newest first` : null} />
      {error && <ErrorBox>{error}</ErrorBox>}
      {!error && orders.length === 0 && (
        <div className="bg-white border border-gray-200 px-6 py-14 text-center">
          <span className="mx-auto mb-5 w-14 h-14 rounded-full bg-canvas flex items-center justify-center text-gray-500">{ICONS.orders}</span>
          <p className="text-lg font-light">You haven't placed any orders yet.</p>
          <p className="mt-1 text-sm text-gray-500">When you do, you'll be able to follow them here.</p>
          <Link to="/products" className="btn mt-7">Shop products</Link>
        </div>
      )}
      <ul className="space-y-4">
        {orders.map((o) => (
          <li key={o.id} className="bg-white border border-gray-200">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3.5 bg-canvas/60 border-b border-gray-200 text-sm">
              <div><p className="label !text-[10px]">Order placed</p><p className="mt-0.5">{orderDate(o.created_at)}</p></div>
              <div><p className="label !text-[10px]">Total</p><p className="mt-0.5 tabular-nums">{money(o.total)}</p></div>
              <div><p className="label !text-[10px]">Order</p><p className="mt-0.5">#{o.id}</p></div>
              <div className="ml-auto"><StatusBadge status={o.status} /></div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 px-5 py-5">
              <Thumbs items={o.items} />
              <p className="flex-1 min-w-0 text-sm text-gray-600 leading-relaxed">
                {o.items.map((i) => `${i.name}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join(', ')}
              </p>
              <Link to={`/account/orders/${o.id}`} className="btn-outline !px-5 !py-2.5 flex-shrink-0 self-start sm:self-center">View order</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ---------- account details ---------- */

const Field = ({ label, hint, ...props }) => (
  <label className="block">
    <span className="block text-xs text-gray-600 mb-2">{label}</span>
    <input className="input disabled:bg-canvas disabled:text-gray-500" {...props} />
    {hint && <span className="block mt-1.5 text-xs text-gray-500">{hint}</span>}
  </label>
)

const Saved = ({ children }) => <p role="status" className="bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-3">{children}</p>

function Details() {
  const { user, updateUser } = useAuth()
  const [form, setForm] = useState({ first_name: user.first_name, last_name: user.last_name })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(['', ''])
  const changed = form.first_name !== user.first_name || form.last_name !== user.last_name

  async function save(e) {
    e.preventDefault(); setBusy(true); setMsg(['', ''])
    try {
      updateUser(await api('/auth/me/', { method: 'PATCH', body: { first_name: form.first_name.trim(), last_name: form.last_name.trim() } }))
      setMsg(['ok', 'Your details are saved.'])
    } catch (err) { setMsg(['err', err.message]) } finally { setBusy(false) }
  }

  return (
    <section>
      <SectionTitle title="Account details" text="Your name is used on your orders and emails." />
      <form onSubmit={save} className="bg-white border border-gray-200 p-5 sm:p-7 max-w-2xl space-y-5">
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="First name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required autoComplete="given-name" maxLength={150} />
          <Field label="Last name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} autoComplete="family-name" maxLength={150} />
        </div>
        <Field label="Email address" value={user.email} disabled />
        <Field label="Mobile number" value={user.phone || 'Not added'} disabled hint={<>To change your email or mobile number, <Link to="/contact" className="underline underline-offset-2 hover:text-black">contact us</Link>.</>} />
        {msg[0] === 'ok' && <Saved>{msg[1]}</Saved>}
        {msg[0] === 'err' && <ErrorBox>{msg[1]}</ErrorBox>}
        <button className="btn" disabled={busy || !changed}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </section>
  )
}

/* ---------- password ---------- */

function Password() {
  const blank = { current_password: '', new_password: '', confirm: '' }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(['', ''])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function save(e) {
    e.preventDefault(); setMsg(['', ''])
    if (form.new_password !== form.confirm) return setMsg(['err', 'The new passwords don\'t match.'])
    setBusy(true)
    try {
      await api('/auth/password/', { method: 'POST', body: { current_password: form.current_password, new_password: form.new_password } })
      setForm(blank)
      setMsg(['ok', 'Your password has been changed. Use the new one next time you sign in.'])
    } catch (err) {
      // Every reason the server gave, e.g. "This password is too common. This password is entirely numeric."
      const reasons = err.data && typeof err.data === 'object' ? Object.values(err.data).flat().filter((x) => typeof x === 'string') : []
      setMsg(['err', reasons.join(' ') || err.message])
    } finally { setBusy(false) }
  }

  return (
    <section>
      <SectionTitle title="Password" text="Use at least 8 characters, and not one you use on other sites." />
      <form onSubmit={save} className="bg-white border border-gray-200 p-5 sm:p-7 max-w-2xl space-y-5">
        <Field label="Current password" type="password" value={form.current_password} onChange={set('current_password')} required autoComplete="current-password" />
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="New password" type="password" value={form.new_password} onChange={set('new_password')} required minLength={8} autoComplete="new-password" />
          <Field label="Confirm new password" type="password" value={form.confirm} onChange={set('confirm')} required minLength={8} autoComplete="new-password" />
        </div>
        {msg[0] === 'ok' && <Saved>{msg[1]}</Saved>}
        {msg[0] === 'err' && <ErrorBox>{msg[1]}</ErrorBox>}
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </section>
  )
}

/* ---------- sign in ---------- */

function SignIn() {
  const navigate = useNavigate()
  const from = useLocation().state?.from || '/account'
  return (
    <div className="min-h-[calc(100vh-3.5rem)] lg:min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 pt-6 pb-10">
      <div className="w-full max-w-[760px] animate-fade-up"><AuthCard heading="h1" onDone={() => navigate(from, { replace: true })} /></div>
    </div>
  )
}

const SECTIONS = { orders: Orders, details: Details, password: Password }

/** section: 'orders' (the /account page), 'details' or 'password' */
export default function Account({ section = 'orders' }) {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  if (!user && section === 'orders') return <SignIn />
  const Section = SECTIONS[section]
  return <AccountShell><Section /></AccountShell>
}
