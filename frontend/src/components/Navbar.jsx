import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useContent } from '../context/ContentContext.jsx'
import { SmartLink } from './RichText.jsx'
import ScrollProgress from './ScrollProgress.jsx'
import { CartIcon, CloseIcon, MenuIcon, SearchIcon, UserIcon } from './Icons.jsx'

/** The menu links from Admin → Website content. `end`: the home link is the current page only on the home page itself. */
export function useNav() {
  return useContent('menu').links.filter((n) => n.label && n.to).map((n) => ({ ...n, end: n.to === '/' }))
}

/** A desktop menu link: a rounded tile; the current page's tile is a soft tint of the brand green. */
const TILE = 'text-black text-sm lg:text-base px-3 lg:px-4 py-1.5 lg:py-2 rounded-lg flex items-center transition-[background-color,box-shadow] duration-200'

export default function Navbar() {
  const { count, setOpen: openCart } = useCart()
  const NAV = useNav()
  const brand = useContent('brand')
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { user, setLoginOpen } = useAuth()
  // Signed-out visitors get the sign-in pop-up instead of leaving the page they're on
  const askLogin = (e) => {
    if (user || pathname === '/account' || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault(); setOpen(false); setLoginOpen(true)
  }
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  // On the home page the hero sits under the navbar, so it stays see-through until you scroll.
  const clear = pathname === '/' && !scrolled && !open
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const inputRef = useRef(null)
  useEffect(() => { setOpen(false); setSearching(false) }, [pathname])
  useEffect(() => { if (searching) inputRef.current?.focus() }, [searching])

  function submit(e) {
    e.preventDefault()
    const term = q.trim()
    navigate(term ? `/products?q=${encodeURIComponent(term)}` : '/products')
    setSearching(false); setOpen(false)
  }

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 border-b transition-[background-color,border-color] duration-300 ${clear ? 'bg-transparent border-transparent' : 'bg-canvas border-gray-200/50'}`}>
      <div className="page-x">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center h-14 lg:h-16">
          {/* Left: nav links (desktop) / menu button (mobile) */}
          <div className="flex items-center h-full">
            <div className="hidden md:flex items-center gap-2 lg:gap-4 h-full -ml-3 lg:-ml-4">
              {NAV.map((n) => !n.to.startsWith('/') ? (
                <SmartLink key={n.to} to={n.to} className={`${TILE} hover:bg-black/[0.04]`}>{n.label}</SmartLink>
              ) : (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  className={({ isActive }) =>
                    `${TILE} ${
                      isActive
                        ? 'font-medium bg-accent/[0.07] ring-1 ring-inset ring-accent/[0.12]'
                        : 'font-normal hover:bg-black/[0.04]'
                    }`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </div>
            <button className="md:hidden text-black p-2 -ml-2" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>

          {/* Centre: logo */}
          <Link to="/" className="flex items-center justify-center" aria-label={`${brand.site_name} home`}>
            <img src={brand.logo} alt={brand.site_name} className="h-6 lg:h-7 w-auto max-w-[40vw] object-contain" />
          </Link>

          {/* Right: account + cart */}
          <div className="flex items-center justify-end gap-3 sm:gap-4 lg:gap-6">
            <form onSubmit={submit} role="search" className={`${searching ? 'hidden md:flex' : 'hidden'} items-center gap-2 w-56 lg:w-72 border-b border-black/40 focus-within:border-black transition-colors`}>
              <SearchIcon className="w-[18px] h-[18px] text-gray-500 flex-shrink-0" />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setSearching(false)} placeholder="Search products" aria-label="Search products" className="flex-1 min-w-0 bg-transparent py-1.5 text-sm outline-none placeholder:text-gray-400" />
              <button type="button" onClick={() => setSearching(false)} aria-label="Close search" className="text-gray-500 hover:text-black"><CloseIcon className="w-[18px] h-[18px]" /></button>
            </form>
            <button onClick={() => setSearching(true)} aria-label="Search products" className={`${searching ? 'hidden' : 'hidden md:block'} text-black hover:text-accent transition-colors`}><SearchIcon /></button>
            <Link to="/account" onClick={askLogin} aria-label={user ? 'Account' : 'Sign in'} className="text-black hover:text-accent transition-colors"><UserIcon /></Link>
            <button id="cart-button" onClick={() => openCart(true)} aria-label={`Shopping cart, ${count} items`} className="relative text-black hover:text-accent transition-colors">
              <CartIcon />
              {count > 0 && (
                <span key={count} className="animate-fade-up absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-black text-[10px] font-semibold flex items-center justify-center">{count}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      <ScrollProgress />
      {open && (
        <div className="md:hidden border-t border-gray-200/50 bg-canvas animate-fade-up">
          <form onSubmit={submit} role="search" className="page-x py-3 border-b border-gray-200/50 flex items-center gap-3">
            <SearchIcon className="w-[18px] h-[18px] text-gray-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" className="flex-1 bg-transparent py-1 text-base outline-none placeholder:text-gray-400" />
          </form>
          {[...NAV, { to: '/account', label: user ? 'Account' : 'Sign in' }, { to: '/cart', label: 'Cart' }].map((n) => (
            <SmartLink key={n.to} to={n.to} onClick={n.to === '/account' ? askLogin : undefined} className="block page-x py-4 text-base border-b border-gray-200/50">{n.label}</SmartLink>
          ))}
        </div>
      )}
    </nav>
  )
}
