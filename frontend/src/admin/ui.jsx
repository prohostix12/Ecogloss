import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api.js'

/* ---------- toast ---------- */
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [t, setT] = useState(null)
  const timer = useRef()
  const show = useCallback((msg, kind = 'ok') => {
    setT({ msg, kind }); clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="fixed bottom-6 right-6 z-[90]">
        {t && <div className={`px-5 py-3 text-sm text-white shadow-xl animate-fade-up ${t.kind === 'err' ? 'bg-red-600' : 'bg-ink'}`}>{t.msg}</div>}
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- data ---------- */
// Paginated/filtered list loader for admin endpoints. `params` is a plain object.
export function useAdminList(path, params = {}) {
  const key = JSON.stringify(params)
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    const qs = new URLSearchParams(Object.entries(JSON.parse(key)).filter(([, v]) => v !== '' && v != null)).toString()
    setState((s) => ({ ...s, loading: true }))
    api(`${path}${qs ? `?${qs}` : ''}`)
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error) => alive && setState({ data: null, loading: false, error }))
    return () => { alive = false }
  }, [path, key, tick])
  return { ...state, rows: state.data?.results ?? state.data ?? [], count: state.data?.count ?? 0, reload: () => setTick((n) => n + 1) }
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

/* ---------- presentational ---------- */
export const inp = 'w-full min-h-[44px] rounded-lg bg-white border border-gray-300 px-3.5 py-2.5 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-gray-500 hover:border-gray-400 focus:border-accent-dark focus:ring-2 focus:ring-accent/30'
export const btn = 'inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg bg-black text-white text-sm px-5 py-2.5 transition-colors hover:bg-accent hover:text-black disabled:opacity-50 disabled:pointer-events-none'
export const btnGhost = 'inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-gray-300 bg-white text-sm px-4 py-2.5 transition-colors hover:border-black disabled:opacity-50'
export const btnDanger = 'inline-flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-red-300 text-red-600 bg-white text-sm px-4 py-2.5 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50'

export const Spinner = () => <div className="flex justify-center py-16" role="status"><div className="w-7 h-7 rounded-full border-2 border-gray-300 border-t-accent animate-spin" /></div>

export function Page({ title, action, children }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl lg:text-3xl font-light tracking-tight">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  )
}

export const Card = ({ className = '', children }) => <div className={`rounded-lg bg-white border border-gray-200 ${className}`}>{children}</div>

const TONES = {
  pending: 'bg-amber-100 text-amber-800', paid: 'bg-blue-100 text-blue-800', shipped: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-green-100 text-green-800', cancelled: 'bg-gray-200 text-gray-600',
  on: 'bg-green-100 text-green-800', off: 'bg-gray-200 text-gray-600', warn: 'bg-red-100 text-red-700', new: 'bg-accent/30 text-black',
}
export const Badge = ({ tone, children }) => <span className={`inline-block text-[11px] uppercase tracking-wider px-2 py-0.5 ${TONES[tone] || TONES.off}`}>{children}</span>

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={title}>
      <button className="fixed inset-0 bg-black/50 cursor-default animate-fade-in" aria-label="Close" onClick={onClose} />
      <div className={`relative w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} bg-canvas rounded-xl shadow-2xl my-auto animate-fade-up`}>
        <div className="flex items-center justify-between px-6 h-14 border-b border-gray-200 bg-white rounded-t-xl">
          <h2 className="text-lg font-normal">{title}</h2>
          <button onClick={onClose} className="text-2xl leading-none text-gray-500 hover:text-black" aria-label="Close">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ title, text, confirmLabel = 'Delete', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-gray-600 mb-6">{text}</p>
      <div className="flex justify-end gap-3">
        <button className={btnGhost} onClick={onClose}>Cancel</button>
        <button className={btnDanger} disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false) } }}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </Modal>
  )
}

export function Pager({ page, count, size = 24, onPage }) {
  const pages = Math.max(1, Math.ceil(count / size))
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
      <span>{count} total</span>
      <div className="flex items-center gap-2">
        <button className={btnGhost} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span>Page {page} / {pages}</span>
        <button className={btnGhost} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}

export const Table = ({ head, children, empty }) => (
  <Card className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead><tr className="text-left text-[11px] uppercase tracking-wider text-gray-500 border-b border-gray-200">{head.map((h, i) => <th key={i} className="px-4 py-3 font-normal whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-gray-100">{children}</tbody>
    </table>
    {empty && <p className="text-center text-gray-500 py-12">{empty}</p>}
  </Card>
)

export const Label = ({ label, children, hint }) => (
  <label className="block"><span className="block text-xs text-gray-600 mb-1.5">{label}</span>{children}{hint && <span className="block text-[11px] text-gray-500 mt-1">{hint}</span>}</label>
)

export const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtDateTime = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
