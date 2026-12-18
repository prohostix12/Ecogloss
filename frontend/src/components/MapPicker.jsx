import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { addressAt } from '../lib/location.js'
import { CloseIcon } from './Icons.jsx'

// After "Use my current location": a map centred where the device thinks it is, with a pin fixed in the middle.
// The customer drags the map until the pin is on their building, so the address is right even when the device's own
// fix is a few hundred metres out (as it usually is on a laptop). `onConfirm` gets the address at the pin.

const WAIT = 500 // ms after the map stops moving before looking up the address there
const zoomFor = (accuracy) => (accuracy <= 60 ? 18 : accuracy <= 250 ? 17 : accuracy <= 800 ? 16 : 14)
const line = (a) => [a.area, a.city, [a.state, a.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ')
const why = (err) => (err.status === 429 ? 'Too many lookups for now. Wait a minute, then move the map a little.' : err.data?.detail || err.message)

export default function MapPicker({ start, onConfirm, onClose }) {
  const box = useRef(null)
  const map = useRef(null)
  const asked = useRef(0)
  const [ready, setReady] = useState(false)
  const [moving, setMoving] = useState(false)
  const [found, setFound] = useState(null) // the address at the pin
  const [state, setState] = useState('looking') // looking | ok | error
  const [problem, setProblem] = useState('')

  // The address under the pin; only the newest answer counts
  const look = async () => {
    const n = ++asked.current
    const { lat, lng } = map.current.getCenter()
    setState('looking')
    try {
      const a = await addressAt(+lat.toFixed(6), +lng.toFixed(6))
      if (n === asked.current) { setFound(a); setState('ok') }
    } catch (err) {
      if (n === asked.current) { setFound(null); setProblem(why(err)); setState('error') }
    }
  }

  useEffect(() => {
    let alive = true
    let timer
    ;(async () => {
      const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      if (!alive || !box.current) return
      const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([start.lat, start.lng], zoomFor(start.accuracy))
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      }).addTo(m)
      // Where the device's own fix could be
      L.circle([start.lat, start.lng], { radius: start.accuracy, color: '#6f9f35', weight: 1, fillColor: '#8BC34A', fillOpacity: 0.1, interactive: false }).addTo(m)
      m.attributionControl.setPrefix(false)
      m.on('movestart', () => { setMoving(true); clearTimeout(timer); asked.current++ })
      m.on('moveend', () => { setMoving(false); clearTimeout(timer); timer = setTimeout(look, WAIT) })
      map.current = m
      setReady(true)
      look()
    })().catch(() => { if (alive) { setProblem("The map couldn't load. Check your connection, or close this and type your address."); setState('error') } })
    return () => { alive = false; clearTimeout(timer); map.current?.remove(); map.current = null }
  }, []) // eslint-disable-line

  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = '' }
  }, [onClose])

  const back = () => map.current?.setView([start.lat, start.lng], zoomFor(start.accuracy))
  const confirm = () => found && onConfirm(found)

  // Drawn at the end of the page, so nothing on it (such as the phone's tab bar) can cover it
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="map-title">
      <button type="button" className="absolute inset-0 bg-black/50 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="relative w-full sm:max-w-2xl bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden flex flex-col max-h-[100dvh]">
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4">
          <div>
            <h2 id="map-title" className="text-lg sm:text-xl">Confirm your location</h2>
            <p className="mt-1 text-[13px] sm:text-sm text-gray-600">Drag the map to put the pin exactly on your building. {start.accuracy > 100 && 'Your device can only tell roughly where you are, so check it carefully.'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex-shrink-0 w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-black"><CloseIcon width={20} height={20} /></button>
        </div>

        <div className="relative h-[52dvh] sm:h-[420px] bg-[#e8e8e4]">
          <div ref={box} className="absolute inset-0" aria-label="Map. Drag to move the pin, or use the arrow keys." />
          {!ready && state !== 'error' && <p className="absolute inset-0 flex items-center justify-center text-sm text-gray-600">Loading the map…</p>}
          {ready && (
            <>
              {/* The pin stays in the middle while the map moves under it; its tip marks the spot */}
              <svg width="38" height="50" viewBox="0 0 38 50" aria-hidden className={`absolute left-1/2 top-1/2 -translate-x-1/2 z-[500] pointer-events-none drop-shadow-[0_6px_6px_rgba(0,0,0,.3)] transition-transform duration-200 ${moving ? '-translate-y-[calc(100%+10px)]' : '-translate-y-full'}`}>
                <path d="M19 1C9.1 1 1 9 1 18.8 1 32 19 49 19 49s18-17 18-30.2C37 9 28.9 1 19 1z" fill="#1a1a1a" />
                <circle cx="19" cy="18.5" r="6.5" fill="#8BC34A" />
              </svg>
              <span aria-hidden className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[499] pointer-events-none rounded-full bg-black/30 transition-all duration-200 ${moving ? 'w-2 h-1' : 'w-3 h-1.5'}`} />
              <button type="button" onClick={back} className="absolute right-3 bottom-8 z-[500] h-10 px-3.5 rounded-lg bg-white shadow-md text-sm font-medium inline-flex items-center gap-2 hover:bg-gray-50">
                <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden className="text-accent-dark"><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="9" cy="9" r="5.2" /><path d="M9 1v2.4M9 14.6V17M1 9h2.4M14.6 9H17" /></g><circle cx="9" cy="9" r="2" fill="currentColor" /></svg>
                My location
              </button>
            </>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-gray-200">
          <p className="label mb-1.5">Address at the pin</p>
          <p role="status" className={`min-h-[44px] text-[15px] leading-snug ${state === 'error' ? 'text-red-600' : ''}`}>
            {moving ? <span className="text-gray-500">Drop the pin to see the address…</span>
              : state === 'looking' ? <span className="text-gray-500">Finding the address…</span>
              : state === 'error' ? problem
              : line(found) || 'No address details here. Move the pin onto a building or street.'}
          </p>
          <div className="mt-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-gray-500">Next you'll add your house or flat number.</p>
            <div className="flex gap-3">
              <button type="button" onClick={onClose} className="flex-1 sm:flex-none h-11 px-5 rounded-lg border border-gray-300 text-sm hover:border-black">Cancel</button>
              <button type="button" onClick={confirm} disabled={moving || state !== 'ok' || !line(found)} className="flex-1 sm:flex-none h-11 px-6 rounded-lg bg-accent text-black text-sm font-medium hover:bg-black hover:text-white disabled:opacity-50 disabled:pointer-events-none">Confirm location</button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
