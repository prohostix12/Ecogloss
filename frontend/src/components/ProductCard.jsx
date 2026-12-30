import { Link } from 'react-router-dom'
import { money } from '../lib/api.js'
import { useCart } from '../context/CartContext.jsx'
import Stars from './Stars.jsx'

// Cards are the page's own colour (the blending needs it on the photo area), and show just the product: its cut-out if it has one, or else its
// photo, blended into the page so that a white background disappears.
const PHOTO = 'absolute inset-0 w-full h-full object-contain'
const BLEND = 'mix-blend-multiply'

// `landing`: the hero product whose bottles fly into this card ('utr-clr', 'pro' or 'premium'). They stay on top of it,
// so its photo gives way to them (three/landing.js).
// The photo area is a little wider than tall; square photos show whole in the middle of it.
export default function ProductCard({ product, landing }) {
  const { add } = useCart()
  // That card keeps its photo still, or the bottles would land on a moving or different picture
  const hoverImage = !landing && (product.hover_cutout || product.hover_image)
  return (
    <div data-fly-card className="group flex flex-col">
      <Link data-fly-source data-bottle-landing={landing || undefined} to={`/products/${product.slug}`} className="block relative aspect-[5/4] overflow-hidden bg-canvas">
        <img src={product.cutout || product.image} alt={product.name} loading="lazy" style={landing ? { opacity: 'calc(1 - var(--stage, 0))' } : undefined} className={`${PHOTO} ${product.cutout ? '' : BLEND} ${landing ? '' : 'transition-all duration-700 group-hover:scale-105'} ${hoverImage ? 'group-hover:opacity-0' : ''}`} />
        {hoverImage && <img src={hoverImage} alt="" loading="lazy" className={`${PHOTO} ${product.hover_cutout ? '' : BLEND} opacity-0 scale-105 transition-all duration-700 group-hover:opacity-100 group-hover:scale-100`} />}
        {!product.in_stock && <span className="absolute top-3 left-3 bg-black text-white text-xs px-3 py-1">Sold out</span>}
        {product.compare_at_price && product.in_stock && <span className="absolute top-3 left-3 bg-accent text-black text-xs font-medium px-3 py-1">Save {money(product.compare_at_price - product.price)}</span>}
        {product.in_stock && (
          <button onClick={(e) => { e.preventDefault(); add(product, 1, e.currentTarget) }}
            className="hidden md:block absolute left-0 right-0 bottom-0 bg-black text-white text-sm py-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300 hover:bg-accent hover:text-black">
            Quick add +
          </button>
        )}
      </Link>
      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <p className="label mb-1.5 max-sm:text-[11px]">{product.category}</p>
        <Link to={`/products/${product.slug}`} className="text-sm sm:text-base font-normal leading-snug hover:text-accent-dark transition-colors">{product.name}</Link>
        <p className="text-[13px] text-gray-500 mt-0.5">{product.size}</p>
        {product.review_count > 0 && (
          <Link to={`/products/${product.slug}#reviews`} className="mt-1.5 inline-flex items-center gap-1.5 self-start text-[12px] text-gray-500 hover:text-black" aria-label={`Rated ${product.rating} out of 5 from ${product.review_count} reviews`}>
            <Stars value={product.rating} size={12} /><span aria-hidden className="tabular-nums">({product.review_count})</span>
          </Link>
        )}
        <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-sm sm:text-base">
            {money(product.price)}
            {product.compare_at_price && <span className="ml-1.5 text-[13px] text-gray-500 line-through">{money(product.compare_at_price)}</span>}
          </p>
          <button className="max-sm:py-1.5 text-[13px] sm:text-sm font-medium underline underline-offset-4 hover:text-accent-dark transition-colors disabled:opacity-40 disabled:no-underline" disabled={!product.in_stock} onClick={(e) => add(product, 1, e.currentTarget)}>
            Add to cart
          </button>
        </div>
      </div>
    </div>
  )
}
