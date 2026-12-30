import { createContext, useContext, useEffect, useState } from 'react'
import { api, money } from '../lib/api.js'

// Store-wide settings (shipping rules, contact details) managed from the admin panel.
const DEFAULTS = {
  flat_shipping: 50, free_shipping: false, free_shipping_over: 0, free_shipping_upto: null,
  contact_email: 'jkandjkgroup@gmail.com', contact_phone: '+91 73067 52719', business_hours: 'Mon – Fri, 9:00 – 17:00',
  online_payment: null, // set by the server: 'razorpay', 'demo' (development) or null
  phone_verification: false, // the server says whether sign-up texts a code
}
const SettingsContext = createContext(DEFAULTS)
export const useSettings = () => useContext(SettingsContext)

// Shipping on an order of this subtotal: the flat rate, unless free shipping is on and the subtotal is in its range.
// The server works it out the same way (core/models.py, SiteSettings.shipping_for) and its answer is the one charged.
export const shippingFor = (s, subtotal) =>
  s.free_shipping && subtotal >= s.free_shipping_over && (s.free_shipping_upto == null || subtotal <= s.free_shipping_upto) ? 0 : s.flat_shipping

/** "Free shipping on orders of ₹499 or more", or '' while free shipping is off */
export function freeShippingText(s) {
  if (!s.free_shipping) return ''
  if (s.free_shipping_upto != null) return `Free shipping on orders from ${money(s.free_shipping_over)} to ${money(s.free_shipping_upto)}`
  return s.free_shipping_over > 0 ? `Free shipping on orders of ${money(s.free_shipping_over)} or more` : 'Free shipping on every order'
}

export function SettingsProvider({ children }) {
  const [s, setS] = useState(DEFAULTS)
  useEffect(() => {
    api('/settings/', { auth: false })
      .then((d) => setS({ ...d, flat_shipping: Number(d.flat_shipping), free_shipping_over: Number(d.free_shipping_over), free_shipping_upto: d.free_shipping_upto == null ? null : Number(d.free_shipping_upto) }))
      .catch(() => {})
  }, [])
  return <SettingsContext.Provider value={s}>{children}</SettingsContext.Provider>
}
