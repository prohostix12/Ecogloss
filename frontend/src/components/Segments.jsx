// A row of quick filters where one is always on. `options` is [[value, text], …]. Scrolls sideways when it doesn't fit.
export default function Segments({ label, value, options, onChange, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`max-w-full overflow-x-auto rounded-lg border border-gray-300 bg-white p-1 ${className}`}>
      <div className="flex gap-1 w-max">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
            className={`h-[34px] rounded-md px-3 text-sm whitespace-nowrap transition-colors ${v === value ? 'bg-black text-white' : 'text-gray-700 hover:bg-gray-100'}`}>{text}</button>
        ))}
      </div>
    </div>
  )
}
