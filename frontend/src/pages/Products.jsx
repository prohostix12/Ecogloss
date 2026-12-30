import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import SearchField from '../components/SearchField.jsx'
import Select from '../components/Select.jsx'
import { ErrorBox, PageHeader, Spinner } from '../components/ui.jsx'
import { useContent } from '../context/ContentContext.jsx'
import useFetch from '../lib/useFetch.js'

const SORTS = [['', 'Featured'], ['price', 'Price: low to high'], ['-price', 'Price: high to low'], ['name', 'Name']]

export default function Products() {
  const c = useContent('shop')
  const [params, setParams] = useSearchParams()
  const ordering = params.get('ordering') || ''
  const search = params.get('q') || ''

  const qs = new URLSearchParams()
  if (ordering) qs.set('ordering', ordering)
  if (search) qs.set('search', search)

  const { data, loading, error } = useFetch(`/products/?${qs}`)

  const update = (k, v) => {
    const next = new URLSearchParams(params)
    v ? next.set(k, v) : next.delete(k)
    setParams(next, { replace: true })
  }

  // The box keeps its own text while typing, and searches once typing pauses
  const [text, setText] = useState(search)
  const sent = useRef(search)
  useEffect(() => {
    if (search !== sent.current) { sent.current = search; setText(search) } // changed elsewhere, e.g. the navbar search
  }, [search])
  useEffect(() => {
    if (text === sent.current) return
    const t = setTimeout(() => { sent.current = text; update('q', text) }, 300)
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line

  return (
    <div>
      <PageHeader label={c.products_label} title={c.products_title} />
      <div className="page-x pb-6 flex items-center justify-between gap-6">
        <p className="hidden md:block text-sm text-gray-500" aria-live="polite">{!error && data && `${data.count} ${data.count === 1 ? 'product' : 'products'}`}</p>
        <div className="flex gap-3 w-full md:w-auto">
          <SearchField className="flex-1 md:flex-none md:w-72" label="Search products" value={text} onChange={setText} />
          <Select className="flex-shrink-0 max-w-[45%] md:max-w-none md:w-60" label="Sort by" prefix="Sort by" value={ordering} options={SORTS} onChange={(v) => update('ordering', v)} />
        </div>
      </div>

      <div className="page-x pb-20 lg:pb-28">
        {loading ? <Spinner /> : error ? <ErrorBox>Could not load products. Please try again.</ErrorBox> : data.results.length === 0 ? (
          <p className="py-16 text-center text-gray-500">{c.no_results}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
            {data.results.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </div>
    </div>
  )
}
