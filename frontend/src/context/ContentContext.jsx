import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { SECTIONS, resolve } from '../content/schema.js'
import { api, money } from '../lib/api.js'
import { freeShippingText, useSettings } from './SettingsContext.jsx'

// The website's words and pictures, as edited in Admin → Website content, over the built-in ones in content/schema.js.
// The last copy is kept in the browser, so returning visitors see the edited site at once while it is checked again.
const CACHE = 'ecogloss.content'
const WAIT = 2500 // ms to wait for the server on a first visit before showing the built-in content

const ContentContext = createContext(null)

const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) } catch { return null } }

export function ContentProvider({ children }) {
  const [saved, setSaved] = useState(readCache)
  const [ready, setReady] = useState(saved !== null)

  const reload = useCallback(() => api('/content/', { auth: false }).then((d) => {
    setSaved(d)
    try { localStorage.setItem(CACHE, JSON.stringify(d)) } catch { /* storage full or blocked: fine */ }
    return d
  }), [])

  useEffect(() => {
    const t = setTimeout(() => setReady(true), WAIT)
    reload().catch(() => {}).finally(() => { clearTimeout(t); setReady(true) })
    return () => clearTimeout(t)
  }, [reload])

  const sections = useMemo(() => Object.fromEntries(SECTIONS.map((s) => [s.key, resolve(s.key, saved?.[s.key])])), [saved])

  // The browser tab and search-result details
  const { page_title: title, meta_description: description, favicon } = sections.brand
  useEffect(() => { document.title = title }, [title])
  useEffect(() => { document.querySelector('meta[name="description"]')?.setAttribute('content', description) }, [description])
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]')
    if (!link) return
    link.href = favicon
    link.type = /\.svg$/i.test(favicon) ? 'image/svg+xml' : /\.ico$/i.test(favicon) ? 'image/x-icon' : ''
  }, [favicon])

  const value = useMemo(() => ({ sections, saved: saved || {}, reload }), [sections, saved, reload])
  if (!ready) return null
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>
}

/** One section of the site's content, every field filled in. */
export const useContent = (key) => useContext(ContentContext).sections[key]
/** For the admin editor: what's saved on the server, and a way to load it again after a change. */
export const useContentStore = () => useContext(ContentContext)

/** Fills in {fee}, {free_shipping}, {email}… from Admin → Settings, plus any `extra` values given. */
export function useFill() {
  const s = useSettings()
  return useCallback((text = '', extra = {}) => {
    const free = freeShippingText(s)
    const vars = {
      fee: money(s.flat_shipping), free_shipping: free ? `${free}.` : '', email: s.contact_email, phone: s.contact_phone,
      hours: s.business_hours, year: String(new Date().getFullYear()), ...extra,
    }
    return String(text)
      .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
      .replace(/\*\*\s*\*\*/g, '') // bold around a placeholder that came out empty
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[ \t]+$/gm, '')
  }, [s])
}
