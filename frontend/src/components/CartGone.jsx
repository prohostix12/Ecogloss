import { useCart } from '../context/CartContext.jsx'
import useFetch from '../lib/useFetch.js'
import ProductCard from './ProductCard.jsx'

// Shown by the cart and checkout when nothing in a saved cart is sold any more: say so, and offer what is.
export default function CartGone() {
  const { lines, clear } = useCart()
  const { data } = useFetch('/products/')
  const products = data?.results?.slice(0, 3) || []
  return (
    <div className="page-x pt-6 lg:pt-8 pb-20 lg:pb-28">
      <h1 className="text-3xl lg:text-4xl font-light tracking-tight mb-3">Your cart needs a refresh</h1>
      <p className="text-gray-600 max-w-2xl">We no longer sell {lines.map((l) => l.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Choose from what's available now to carry on.</p>
      <button type="button" onClick={clear} className="mt-4 text-sm underline underline-offset-4 hover:text-accent-dark">Empty my cart</button>
      {products.length > 0 && (
        <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
          {products.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  )
}
