import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useContent } from '../context/ContentContext.jsx'
import { api } from '../lib/api.js'
import Categories from './Categories.jsx'
import Content from './Content.jsx'
import Customers from './Customers.jsx'
import Dashboard from './Dashboard.jsx'
import Faqs from './Faqs.jsx'
import Messages from './Messages.jsx'
import Orders from './Orders.jsx'
import Pincodes from './Pincodes.jsx'
import Products from './Products.jsx'
import Reviews from './Reviews.jsx'
import Settings from './Settings.jsx'
import { Spinner, ToastProvider } from './ui.jsx'

const I = (d) => (p) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...p}><path d={d} /></svg>
const NAV = [
  ['/admin', 'Dashboard', I('M3 12l9-8 9 8M5 10v10h14V10'), true],
  ['/admin/products', 'Products', I('M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8')],
  ['/admin/categories', 'Categories', I('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z')],
  ['/admin/orders', 'Orders', I('M6 2l-2 4v14h16V6l-2-4zM4 6h16M9 10a3 3 0 006 0')],
  ['/admin/pincodes', 'Delivery areas', I('M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z')],
  ['/admin/customers', 'Customers', I('M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0')],
  ['/admin/reviews', 'Reviews', I('M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z')],
  ['/admin/content', 'Website content', I('M4 4h16v16H4zM4 9h16M9 9v11M12 13h5M12 16.5h3')],
  ['/admin/faqs', 'FAQs', I('M12 21a9 9 0 100-18 9 9 0 000 18zM9.1 9a3 3 0 015.8 1c0 2-3 2.5-3 4.5M12 17.5h.01')],
  ['/admin/messages', 'Messages', I('M3 5h18v14H3zM3 7l9 7 9-7'), false, 'unread'],
  ['/admin/settings', 'Settings', I('M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z')],
]

// On large screens the sidebar is a strip of icons that opens over the page on hover, or when reached with the keyboard.
// Anything with REVEAL only shows while it's open. On phones it's a drawer, always shown in full.
const REVEAL = 'whitespace-nowrap transition-opacity duration-200 lg:opacity-0 lg:group-hover/bar:opacity-100 lg:group-has-[:focus-visible]/bar:opacity-100'

export default function AdminApp() {
  const { user, loading, logout } = useAuth()
  const brand = useContent('brand')
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => { if (user?.is_staff) api('/admin/stats/').then((s) => setUnread(s.unread_messages)).catch(() => {}) }, [user, pathname])

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/account" state={{ from: pathname }} replace />
  if (!user.is_staff) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-5 bg-canvas text-center px-6">
        <p className="text-2xl font-light">You don't have access to the admin panel.</p>
        <Link to="/" className="underline underline-offset-4">Back to the store</Link>
      </div>
    )
  }

  const sidebar = (
    <nav className="flex flex-col h-full overflow-y-auto overflow-x-hidden [scrollbar-width:none]">
      <Link to="/admin" aria-label={`${brand.site_name} admin`} className="block mx-[18px] mt-6 mb-7 self-start overflow-hidden w-[95px] transition-[width] duration-200 lg:w-[36px] lg:group-hover/bar:w-[95px] lg:group-has-[:focus-visible]/bar:w-[95px]"><img src={brand.logo_light} alt="" className="h-6 w-[95px] max-w-none object-contain object-left" /></Link>
      <ul className="flex-1 px-3 space-y-1">
        {NAV.map(([to, label, Icon, end, badge]) => (
          <li key={to}>
            <NavLink to={to} end={end} className={({ isActive }) => `relative flex items-center gap-4 h-11 px-3 text-sm transition-colors ${isActive ? 'bg-white/10 text-white border-l-2 border-accent' : 'text-white/60 hover:text-white hover:bg-white/5 border-l-2 border-transparent'}`}>
              <span className="relative flex-shrink-0"><Icon />{badge === 'unread' && unread > 0 && <span aria-hidden className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-accent ring-2 ring-ink" />}</span>
              <span className={REVEAL}>{label}</span>
              {badge === 'unread' && unread > 0 && <span className={`ml-auto rounded text-[10px] bg-accent text-black px-1.5 py-0.5 font-medium ${REVEAL}`}>{unread}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="flex gap-3 px-[18px] py-5 border-t border-white/10 text-sm">
        <span aria-hidden className="w-9 h-9 flex-shrink-0 rounded-full bg-accent text-black font-medium uppercase flex items-center justify-center">{(user.first_name || user.email)[0]}</span>
        <div className={`min-w-0 ${REVEAL}`}>
          <p className="text-white/80 truncate">{user.first_name || user.email}</p>
          <p className="text-[11px] text-white/50 truncate mb-3">{user.email}</p>
          <div className="flex gap-4">
            <Link to="/" className="text-white/60 hover:text-accent">View store ↗</Link>
            <button onClick={logout} className="text-white/60 hover:text-white">Sign out</button>
          </div>
        </div>
      </div>
    </nav>
  )

  return (
    <ToastProvider>
      <div className="min-h-screen bg-canvas lg:pl-[72px]">
        <aside className="group/bar hidden lg:block fixed inset-y-0 left-0 z-40 w-[72px] overflow-hidden bg-ink text-white transition-[width,box-shadow] duration-200 ease-out hover:w-64 hover:shadow-2xl has-[:focus-visible]:w-64 has-[:focus-visible]:shadow-2xl">{sidebar}</aside>
        {open && (
          <div className="lg:hidden fixed inset-0 z-50"><button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} /><aside className="absolute inset-y-0 left-0 w-64 bg-ink text-white animate-slide-in" style={{ animationName: 'none' }}>{sidebar}</aside></div>
        )}
        <header className="lg:hidden sticky top-0 z-40 h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4">
          <button onClick={() => setOpen(true)} aria-label="Menu" className="p-2 -ml-2"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
          <img src={brand.logo} alt={brand.site_name} className="h-5 max-w-[50vw] object-contain" /><span className="w-8" />
        </header>
        <main className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="orders" element={<Orders />} />
            <Route path="pincodes" element={<Pincodes />} />
            <Route path="customers" element={<Customers />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="content" element={<Content />} />
            <Route path="faqs" element={<Faqs />} />
            <Route path="messages" element={<Messages />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  )
}
