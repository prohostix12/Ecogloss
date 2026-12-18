import flyToCart from '../lib/flyToCart.js'
import { api } from '../lib/api.js'
import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react'

const CartContext = createContext(null)
export const useCart = () => useContext(CartContext)

const KEY = 'ecogloss.cart'
const MAX_QTY = 20

// Cart lines store a snapshot for display only; the server re-prices at checkout.
function reducer(state, a) {
  switch (a.type) {
    case 'add': {
      if (state.length && state.every((l) => l.unavailable)) state = [] // nothing left worth keeping
      const found = state.find((l) => l.id === a.item.id)
      if (found) return state.map((l) => (l.id === a.item.id ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + a.qty) } : l))
      return [...state, { ...a.item, quantity: Math.min(MAX_QTY, a.qty) }]
    }
    case 'set':
      return a.qty < 1 ? state.filter((l) => l.id !== a.id) : state.map((l) => (l.id === a.id ? { ...l, quantity: Math.min(MAX_QTY, a.qty) } : l))
    case 'remove': return state.filter((l) => l.id !== a.id)
    case 'clear': return []
    // Bring saved lines up to date with the store: price, name, photo and how many are left
    case 'sync': return state.map((l) => {
      const now = a.checked.find((c) => c.product === l.id && c.slug === l.slug)
      if (!now) return l
      if (!now.available) return { ...l, unavailable: true }
      const { name, price, size, image } = now.item
      return { ...l, name, price, size, image, unavailable: false, quantity: Math.min(l.quantity, now.stock, MAX_QTY) }
    })
    default: return state
  }
}

export function CartProvider({ children }) {
  const [lines, dispatch] = useReducer(reducer, [], () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
  })
  const [open, setOpen] = useState(false)

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(lines)) }, [lines])

  const value = useMemo(() => ({
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: lines.reduce((n, l) => n + (l.unavailable ? 0 : Number(l.price) * l.quantity), 0),
    open, setOpen,
    // `trigger` (the clicked button) lets us fly a thumbnail to the cart before the item lands.
    add: (p, qty = 1, trigger) => {
      flyToCart(trigger, p.image, () => {
        dispatch({ type: 'add', qty, item: { id: p.id, slug: p.slug, name: p.name, price: p.price, size: p.size, image: p.image } })
        setOpen(true)
      })
    },
    setQty: (id, qty) => dispatch({ type: 'set', id, qty }),
    remove: (id) => dispatch({ type: 'remove', id }),
    clear: () => dispatch({ type: 'clear' }),
    sync: (checked) => dispatch({ type: 'sync', checked }),
  }), [lines, open])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// Compare the saved cart with the store when a page opens. Returns true until the answer is in.
export function useCartCheck() {
  const { lines, sync } = useCart()
  const [checking, setChecking] = useState(lines.length > 0)
  useEffect(() => {
    if (!lines.length) return
    let alive = true
    const asked = lines.map((l) => ({ product: l.id, slug: l.slug || '-' }))
    api('/orders/check-cart/', { method: 'POST', auth: false, body: { lines: asked } })
      .then((r) => alive && sync(r.lines.map((c, i) => ({ ...c, slug: lines[i].slug }))))
      .catch(() => {}) // the server checks again when the order is placed
      .finally(() => alive && setChecking(false))
    return () => { alive = false }
  }, []) // eslint-disable-line
  return checking
}
