import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import AuthCard from './AuthCard.jsx'
import { CloseIcon } from './Icons.jsx'

const SEEN = 'ecogloss.loginPopup'
const SHOW_AFTER = 8000 // ms on the home page before it opens by itself; 0 turns that off
const ASK_AGAIN = 7 * 24 * 60 * 60 * 1000 // and then not again for a week

// Sign-in pop-up: opened from the account icon, and once by itself for new visitors on the home page.
export default function LoginPopup() {
  const { user, loading, loginOpen, setLoginOpen } = useAuth()
  const { open: cartOpen } = useCart()
  const { pathname } = useLocation()
  const dialog = useRef(null)

  useEffect(() => { setLoginOpen(false) }, [pathname, setLoginOpen])

  useEffect(() => {
    if (!SHOW_AFTER || loading || user || loginOpen || cartOpen || pathname !== '/') return
    if (Date.now() - Number(localStorage.getItem(SEEN) || 0) < ASK_AGAIN) return
    const t = setTimeout(() => setLoginOpen(true), SHOW_AFTER)
    return () => clearTimeout(t)
  }, [loading, user, loginOpen, cartOpen, pathname, setLoginOpen])

  // A native modal dialog keeps focus inside and closes on Escape
  useEffect(() => {
    if (!loginOpen) return
    const d = dialog.current
    d.showModal()
    localStorage.setItem(SEEN, Date.now())
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = ''; d.close() }
  }, [loginOpen])

  if (!loginOpen) return null
  const close = () => setLoginOpen(false)
  return (
    <dialog ref={dialog} aria-label="Sign in to EcoGloss" onCancel={(e) => { e.preventDefault(); close() }} onPointerDown={(e) => e.target === dialog.current && close()}
      className="m-auto w-[calc(100%-2rem)] max-w-[760px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-transparent p-0 animate-fade-up backdrop:bg-black/60">
      <div className="relative">
        <AuthCard onDone={close} />
        <button type="button" onClick={close} aria-label="Close" className="absolute right-2.5 top-2.5 w-8 h-8 rounded-full flex items-center justify-center bg-white/20 text-white hover:bg-white/35 md:bg-gray-100 md:text-black md:hover:bg-gray-200 transition-colors"><CloseIcon width={18} height={18} /></button>
      </div>
    </dialog>
  )
}
