import { useEffect, useState } from 'react'
import { api, money } from '../lib/api.js'

// The products in an order, each with its photo, for the order confirmation and the customer's order page.
// The server sends each item's photo, or null when its product has since been removed (a plain tile shows then).
// An order saved before photos were sent has none at all; those items find theirs in the store by name.
export default function OrderItems({ items }) {
  const [byName, setByName] = useState({})
  const old = items.some((i) => !('image' in i))
  useEffect(() => {
    if (!old) return
    let alive = true
    api('/products/', { auth: false })
      .then((d) => alive && setByName(Object.fromEntries(d.results.map((p) => [p.name, p.cutout || p.image]))))
      .catch(() => {})
    return () => { alive = false }
  }, [old])

  return items.map((i) => {
    const photo = 'image' in i ? i.image : byName[i.name]
    return (
      <li key={i.name} className="flex items-center gap-4 py-4 border-b border-gray-300/60">
        <span className="flex-shrink-0 w-16 h-16 rounded-lg bg-white border border-gray-200 overflow-hidden flex items-center justify-center">
          {photo
            ? <img src={photo} alt="" loading="lazy" className="w-full h-full object-contain p-1" />
            : 'image' in i || !old || Object.keys(byName).length ? <img src="/logo.svg" alt="" className="w-3/5 opacity-25" /> : null}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] text-black">{i.name}</span>
          <span className="block mt-0.5 text-[13px] text-gray-500">Qty {i.quantity}{i.quantity > 1 && ` · ${money(i.price)} each`}</span>
        </span>
        <span className="flex-shrink-0 tabular-nums">{money(i.line_total)}</span>
      </li>
    )
  })
}
