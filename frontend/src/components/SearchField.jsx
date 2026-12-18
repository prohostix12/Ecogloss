import { useRef } from 'react'
import { CloseIcon, SearchIcon } from './Icons.jsx'

// The site's search box: an icon, and a button to clear it. `onChange` gets the text.
export default function SearchField({ label, placeholder = label, value, onChange, className = '' }) {
  const input = useRef(null)
  return (
    <div className={`relative min-w-0 ${className}`}>
      <SearchIcon width={18} height={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
      <input ref={input} type="search" placeholder={placeholder} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border border-gray-300 bg-white pl-10 pr-10 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-gray-500 hover:border-gray-400 focus:border-accent-dark focus:ring-2 focus:ring-accent/30 [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => { onChange(''); input.current?.focus() }} className="absolute right-0 top-0 h-11 w-10 flex items-center justify-center text-gray-500 hover:text-black">
          <CloseIcon width={16} height={16} />
        </button>
      )}
    </div>
  )
}
