import { useEffect, useId, useRef, useState } from 'react'
import { SearchIcon } from './Icons.jsx'

const LONG = 10 // lists longer than this get a search box
const ROOM = 350 // px a full list needs; it opens upwards when there isn't that much below

const Chevron = ({ open }) => (
  <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden className={`flex-shrink-0 text-gray-600 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
)

/**
 * The site's dropdown. `options` is [[value, text], …].
 *   label     names it for screen readers
 *   prefix    shown before the choice, as in "Sort by: Name"
 *   caption   shown above it, for forms
 *   floating  shows the label inside the box, to match the checkout fields; with `error` for its message
 * Works from the keyboard like a native one: arrows, Home/End, Enter, Escape, Tab, and typing a name to jump to it.
 */
export default function Select({ label, value, options, onChange, onBlur, prefix, caption, floating, error, name, id, disabled, className = '' }) {
  const own = useId()
  const uid = id || own
  const root = useRef(null)
  const button = useRef(null)
  const list = useRef(null)
  const typed = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0) // highlighted, as a position in `shown`

  const long = options.length > LONG
  const find = q.trim().toLowerCase()
  const shown = find ? options.filter(([, text]) => text.toLowerCase().includes(find)) : options
  const current = options.find(([v]) => v === value)

  const close = (refocus) => { setOpen(false); setQ(''); if (refocus) button.current?.focus(); else onBlur?.() }
  const show = () => {
    if (disabled) return
    const box = button.current.getBoundingClientRect()
    const below = window.innerHeight - box.bottom
    setUp(below < Math.min(ROOM, options.length * 40 + 20) && box.top > below)
    setAt(Math.max(0, options.findIndex(([v]) => v === value)))
    setOpen(true)
  }
  const pick = (i) => { if (shown[i]) onChange(shown[i][0]); close(true) }

  useEffect(() => {
    if (!open) return
    const away = (e) => { if (!root.current?.contains(e.target)) close(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }) // eslint-disable-line
  useEffect(() => {
    const item = open && list.current?.children[at]
    if (!item) return
    // Scroll the list only, never the page
    const box = list.current
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop
    else if (item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight
  }, [open, at, q])

  const jump = (key) => {
    const now = Date.now()
    const text = (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase()
    typed.current = { text, at: now }
    const i = options.findIndex(([, t]) => t.toLowerCase().startsWith(text))
    if (i < 0) return
    if (open) setAt(i); else onChange(options[i][0])
  }
  const onKeyDown = (e) => {
    const inSearch = e.target.tagName === 'INPUT'
    const letter = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show() } else if (letter) jump(e.key)
      return
    }
    const last = shown.length - 1
    const to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), ...(inSearch ? {} : { Home: 0, End: last }) }[e.key]
    if (to !== undefined) { e.preventDefault(); setAt(to) }
    else if (e.key === 'Enter' || (e.key === ' ' && !inSearch)) { e.preventDefault(); pick(at) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) } // closes the list, not the window it's in
    else if (e.key === 'Tab') close(false)
    else if (letter && !inSearch) jump(e.key)
  }

  const active = open && shown[at] ? `${uid}-${at}` : undefined
  const edge = error ? 'border-red-500' : open ? 'border-accent-dark ring-2 ring-accent/30' : 'border-gray-300 hover:border-gray-400'
  return (
    <div className={`min-w-0 ${className}`}>
      {caption && <span className="block text-xs text-gray-600 mb-1.5">{caption}</span>}
      <div ref={root} className="relative" onKeyDown={onKeyDown}>
        <button ref={button} id={uid} name={name} type="button" disabled={disabled} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}-list`} aria-activedescendant={long ? undefined : active}
          aria-label={`${label}: ${current?.[1] ?? 'not chosen'}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${uid}-note` : undefined} data-value={value}
          onClick={() => (open ? close(true) : show())}
          className={`relative w-full flex items-center justify-between gap-3 rounded-lg border bg-white px-3.5 text-left outline-none transition-[border-color,box-shadow] focus-visible:border-accent-dark focus-visible:ring-2 focus-visible:ring-accent/30 disabled:bg-gray-50 disabled:text-gray-500 ${floating ? 'h-[52px] text-[15px]' : 'h-11 text-sm'} ${edge}`}>
          {floating && <span className={`absolute left-3.5 top-[7px] text-xs ${error ? 'text-red-600' : 'text-gray-500'}`}>{label}</span>}
          <span className={`truncate ${floating ? 'pt-[18px]' : ''}`}>{prefix && <span className="hidden md:inline text-gray-500">{prefix}: </span>}{current?.[1] ?? options[0]?.[1]}</span>
          <Chevron open={open} />
        </button>
        {open && (
          <div className={`absolute z-50 right-0 min-w-full w-max max-w-[min(20rem,calc(100vw-3rem))] rounded-lg border border-gray-200 bg-white shadow-[0_12px_32px_-8px_rgba(0,0,0,.2)] overflow-hidden ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}>
            {long && (
              <div className="relative border-b border-gray-200">
                <SearchIcon width={16} height={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0) }} placeholder="Type to find" aria-label={`Find in ${label}`} aria-controls={`${uid}-list`} aria-activedescendant={active} autoComplete="off"
                  className="w-full h-11 pl-10 pr-3 text-sm outline-none placeholder:text-gray-500" />
              </div>
            )}
            <ul ref={list} id={`${uid}-list`} role="listbox" aria-label={label} className="relative max-h-72 overflow-y-auto overscroll-contain py-1.5">
              {shown.map(([v, text], i) => {
                const on = v === value
                return (
                  <li key={v} id={`${uid}-${i}`} role="option" aria-selected={on} onClick={() => pick(i)} onPointerMove={() => i !== at && setAt(i)}
                    className={`mx-1.5 flex items-center justify-between gap-6 rounded-md px-2.5 py-2 text-sm cursor-pointer ${i === at ? 'bg-gray-100' : ''} ${on ? 'font-medium' : 'text-gray-700'}`}>
                    <span>{text}</span>
                    <svg width="14" height="11" viewBox="0 0 14 11" aria-hidden className={`flex-shrink-0 text-accent-dark ${on ? '' : 'invisible'}`}><path d="M1 5.5l4 4 8-8.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </li>
                )
              })}
            </ul>
            {!shown.length && <p className="px-4 pb-4 pt-2 text-sm text-gray-500">Nothing matches “{q.trim()}”.</p>}
          </div>
        )}
      </div>
      {error && <p id={`${uid}-note`} className="mt-1.5 text-[13px] text-red-600">{error}</p>}
    </div>
  )
}
