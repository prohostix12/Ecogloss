import { useState } from 'react'

const PATH = 'M12 2.5l2.94 6.1 6.56.86-4.8 4.6 1.2 6.54L12 17.4l-5.9 3.2 1.2-6.54-4.8-4.6 6.56-.86z'
const Star = ({ size, className }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden><path d={PATH} fill="currentColor" /></svg>
)

/** A rating shown as five stars, filled to the value (4.5 fills four and a half). */
export default function Stars({ value = 0, size = 16, className = '' }) {
  const row = (cls) => <span className={`flex gap-[2px] ${cls}`}>{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={size} />)}</span>
  return (
    <span className={`relative inline-flex flex-shrink-0 ${className}`} role="img" aria-label={`Rated ${value} out of 5`}>
      {row('text-gray-300')}
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${(Math.max(0, Math.min(5, value)) / 5) * 100}%` }}>{row('text-amber-400')}</span>
    </span>
  )
}

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

/** Pick a rating from 1 to 5 by clicking a star (or with the arrow keys). */
export function StarInput({ value, onChange, size = 30 }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div className="flex items-center gap-3">
      <div role="radiogroup" aria-label="Your rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}, ${WORDS[n]}`}
            tabIndex={value === n || (!value && n === 1) ? 0 : -1}
            onClick={() => onChange(n)} onMouseEnter={() => setHover(n)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(5, (value || 0) + 1)) }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(1, (value || 2) - 1)) }
            }}
            className={`transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded ${n <= shown ? 'text-amber-400' : 'text-gray-300'}`}>
            <Star size={size} />
          </button>
        ))}
      </div>
      <span className="text-sm text-gray-600 min-w-[5.5rem]" aria-live="polite">{WORDS[shown]}</span>
    </div>
  )
}
