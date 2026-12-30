import { useContent } from '../context/ContentContext.jsx'

export default function Marquee() {
  const ITEMS = useContent('home').marquee.map((m) => m.text).filter(Boolean)
  if (!ITEMS.length) return null
  const row = [...ITEMS, ...ITEMS]
  return (
    <div className="bg-black text-white overflow-hidden border-y border-black" aria-hidden>
      <div className="flex w-max animate-marquee py-4 lg:py-5">
        {[0, 1].map((k) => (
          <div key={k} className="flex items-center shrink-0">
            {row.map((t, i) => (
              <span key={`${k}-${i}`} className="flex items-center text-sm lg:text-base uppercase tracking-[0.25em] font-light">
                <span className="px-8 lg:px-12">{t}</span><span className="text-accent text-xs">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
