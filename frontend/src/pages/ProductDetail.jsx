import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/ui.jsx'
import { useCart } from '../context/CartContext.jsx'
import { money } from '../lib/api.js'
import { freeShippingText, useSettings } from '../context/SettingsContext.jsx'
import useFetch from '../lib/useFetch.js'

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/products/${slug}/`)
  const { add } = useCart()
  const settings = useSettings()
  const [active, setActive] = useState(0)
  const [qty, setQty] = useState(1)
  useEffect(() => { setActive(0); setQty(1) }, [slug])

  if (loading) return <Spinner />
  if (error) return <div className="page-x py-24"><ErrorBox>{error.status === 404 ? 'Product not found.' : 'Could not load this product.'}</ErrorBox><Link to="/products" className="inline-block mt-6 underline">Back to products</Link></div>

  const max = Math.min(p.stock, 20)
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 border-b border-gray-200">
      <div className="lg:border-r border-gray-300/50 bg-white">
        <div data-fly-source className="relative aspect-square lg:aspect-auto lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16 overflow-hidden">
          <img src={p.images[active]?.image || p.image} alt={p.images[active]?.alt || p.name} className="absolute inset-0 w-full h-full object-cover" />
          {p.images.length > 1 && (
            <div className="absolute bottom-4 left-4 flex gap-2">
              {p.images.map((im, i) => (
                <button key={im.id} onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-pressed={i === active}
                  className={`w-16 h-16 border-2 overflow-hidden bg-white ${i === active ? 'border-black' : 'border-transparent opacity-80 hover:opacity-100'}`}>
                  <img src={im.image} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="px-6 lg:px-12 xl:px-16 py-12 lg:py-20 bg-canvas">
        <nav className="text-xs text-gray-500 mb-8" aria-label="Breadcrumb">
          <Link to="/products" className="hover:text-black">Products</Link> / <span>{p.category}</span>
        </nav>
        <p className="label mb-4">{p.category} · {p.size}</p>
        <h1 className="text-3xl lg:text-5xl font-light tracking-tight mb-4">{p.name}</h1>
        <p className="text-gray-600 mb-6">{p.tagline}</p>
        <p className="text-2xl mb-8">
          {money(p.price)}
          {p.compare_at_price && <span className="ml-3 text-base text-gray-400 line-through">{money(p.compare_at_price)}</span>}
        </p>
        <p className="text-sm lg:text-base text-gray-600 leading-relaxed max-w-lg mb-8">{p.description}</p>

        {p.in_stock ? (
          <div className="flex flex-wrap items-center gap-4 mb-10">
            <div className="flex items-center border border-gray-300 bg-white" role="group" aria-label="Quantity">
              <button className="w-11 h-12 text-lg hover:bg-gray-100" aria-label="Decrease" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="w-10 text-center text-sm" aria-live="polite">{qty}</span>
              <button className="w-11 h-12 text-lg hover:bg-gray-100" aria-label="Increase" onClick={() => setQty((q) => Math.min(max, q + 1))}>+</button>
            </div>
            <button className="btn flex-1 sm:flex-none sm:min-w-[220px]" onClick={(e) => add(p, qty, e.currentTarget)}>Add to cart</button>
          </div>
        ) : <p className="mb-10 text-sm font-medium">Currently sold out</p>}

        {p.features?.length > 0 && (
          <div className="border-t border-gray-300/60 pt-8">
            <p className="label mb-5">Why you'll love it</p>
            <ul className="space-y-3">
              {p.features.map((f) => (
                <li key={f} className="flex gap-3 text-sm lg:text-base text-gray-700"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />{f}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-10 text-xs text-gray-500">{freeShippingText(settings) || `Shipping is ${money(settings.flat_shipping)} per order`}.</p>
      </div>
    </div>
  )
}
