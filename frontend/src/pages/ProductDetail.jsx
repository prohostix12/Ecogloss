import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Reviews from '../components/Reviews.jsx'
import RichText from '../components/RichText.jsx'
import Stars from '../components/Stars.jsx'
import { ErrorBox, Spinner } from '../components/ui.jsx'
import { useCart } from '../context/CartContext.jsx'
import { money } from '../lib/api.js'
import { freeShippingText, useSettings } from '../context/SettingsContext.jsx'
import { useContent } from '../context/ContentContext.jsx'
import useFetch from '../lib/useFetch.js'

/** The admin's sections (How to use, What's included…), each one opens and closes. */
function Sections({ list }) {
  return (
    <div className="mt-10 border-t border-gray-300/60">
      {list.map((s, i) => (
        <details key={i} className="group border-b border-gray-300/60">
          <summary className="flex items-center justify-between gap-4 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm lg:text-base font-medium text-black hover:text-accent-dark transition-colors">
            {s.title}
            <span aria-hidden className="relative w-3.5 h-3.5 flex-shrink-0">
              <span className="absolute top-1/2 left-0 w-full h-[1.5px] -translate-y-1/2 bg-current" />
              <span className="absolute left-1/2 top-0 h-full w-[1.5px] -translate-x-1/2 bg-current transition-transform duration-200 group-open:scale-y-0" />
            </span>
          </summary>
          {s.body && <RichText className="pb-6 max-w-lg">{s.body}</RichText>}
        </details>
      ))}
    </div>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: p, loading, error } = useFetch(`/products/${slug}/`)
  const { add } = useCart()
  const settings = useSettings()
  const c = useContent('shop')
  const [active, setActive] = useState(0)
  const [qty, setQty] = useState(1)
  const [summary, setSummary] = useState(null) // the latest from the reviews below, after someone writes one
  useEffect(() => { setActive(0); setQty(1); setSummary(null) }, [slug])

  if (loading) return <Spinner />
  if (error) return <div className="page-x py-24"><ErrorBox>{error.status === 404 ? 'Product not found.' : 'Could not load this product.'}</ErrorBox><Link to="/products" className="inline-block mt-6 underline">Back to products</Link></div>

  const max = Math.min(p.stock, 20)
  const rating = summary ? summary.average : p.rating
  const count = summary ? summary.count : p.review_count
  return (
    <>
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
        {count > 0 && (
          <a href="#reviews" className="inline-flex items-center gap-2 mb-5 text-sm text-gray-600 hover:text-black group">
            <Stars value={rating} size={16} />
            <span className="text-black tabular-nums">{rating.toFixed(1)}</span>
            <span className="underline underline-offset-4 decoration-gray-300 group-hover:decoration-black">{count} {count === 1 ? 'review' : 'reviews'}</span>
          </a>
        )}
        <p className="text-gray-600 mb-6">{p.tagline}</p>
        <p className="text-2xl mb-8">
          {money(p.price)}
          {p.compare_at_price && <span className="ml-3 text-base text-gray-400 line-through">{money(p.compare_at_price)}</span>}
        </p>
        {p.description && <RichText className="max-w-lg mb-8">{p.description}</RichText>}

        {p.in_stock ? (
          <div className="flex flex-wrap items-center gap-4 mb-10">
            <div className="flex items-center border border-gray-300 bg-white" role="group" aria-label="Quantity">
              <button className="w-11 h-12 text-lg hover:bg-gray-100" aria-label="Decrease" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span className="w-10 text-center text-sm" aria-live="polite">{qty}</span>
              <button className="w-11 h-12 text-lg hover:bg-gray-100" aria-label="Increase" onClick={() => setQty((q) => Math.min(max, q + 1))}>+</button>
            </div>
            <button className="btn flex-1 sm:flex-none sm:min-w-[220px]" onClick={(e) => add(p, qty, e.currentTarget)}>{c.add_to_cart}</button>
          </div>
        ) : <p className="mb-10 text-sm font-medium">{c.sold_out}</p>}

        {p.features?.length > 0 && (
          <div className="border-t border-gray-300/60 pt-8">
            {c.features_label && <p className="label mb-5">{c.features_label}</p>}
            <ul className="space-y-3">
              {p.features.map((f) => (
                <li key={f} className="flex gap-3 text-sm lg:text-base text-gray-700"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />{f}</li>
              ))}
            </ul>
          </div>
        )}
        {p.sections?.length > 0 && <Sections list={p.sections} />}
        <p className="mt-10 text-xs text-gray-500">{freeShippingText(settings) || `Shipping is ${money(settings.flat_shipping)} per order`}.</p>
      </div>
    </div>
    <Reviews slug={p.slug} onSummary={setSummary} />
    </>
  )
}
