import { useEffect, useState } from 'react'
import SearchField from '../components/SearchField.jsx'
import Segments from '../components/Segments.jsx'
import Stars, { StarInput } from '../components/Stars.jsx'
import { api } from '../lib/api.js'
import { Badge, Confirm, Label, Modal, Page, Pager, Spinner, Table, btn, btnGhost, fmtDate, inp, useAdminList, useDebounced, useToast } from './ui.jsx'

// Admin → Reviews: what customers say about the products. Staff can hide a review from the store or delete it.
// They can also add a review a customer sent another way (WhatsApp, phone…) and change those, but never change what
// a customer wrote themselves. A review staff add is "Verified buyer" only when it's linked to an account that bought it.

async function allProducts() {
  const out = []
  for (let page = 1; page < 50; page++) {
    const d = await api(`/admin/products/?ordering=name&page=${page}`)
    out.push(...(d.results ?? d))
    if (!d.next) break
  }
  return out
}

function ReviewForm({ review, onClose, onSaved }) {
  const toast = useToast()
  const [products, setProducts] = useState(null)
  const [f, setF] = useState({
    product: review?.product ?? '', author_name: review?.author_name ?? '', customer_email: review?.customer ?? '',
    rating: review?.rating ?? 0, title: review?.title ?? '', body: review?.body ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  useEffect(() => { allProducts().then(setProducts).catch((e) => toast(e.message, 'err')) }, []) // eslint-disable-line
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const err = (k) => errors[k] && <span className="block text-xs text-red-600 mt-1">{[].concat(errors[k]).join(' ')}</span>

  async function save(e) {
    e.preventDefault()
    if (!f.rating) return setErrors({ rating: 'Choose a star rating.' })
    setBusy(true); setErrors({})
    try {
      const body = { ...f, product: Number(f.product) }
      await api(review ? `/admin/reviews/${review.id}/` : '/admin/reviews/', { method: review ? 'PATCH' : 'POST', body })
      toast(review ? 'Review updated' : 'Review added — it’s on the product page now')
      onSaved()
    } catch (err) { setErrors(err.data || {}); toast(err.message, 'err') } finally { setBusy(false) }
  }

  return (
    <Modal title={review ? 'Edit review' : 'Add a review'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <p className="text-xs text-gray-500 -mt-1">For a review a customer sent you another way, such as WhatsApp or a phone call. It shows on the product page for everyone.</p>
        <Label label="Product">
          <select className={inp} value={f.product} onChange={set('product')} required disabled={!products}>
            <option value="">{products ? 'Choose a product' : 'Loading products…'}</option>
            {products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {err('product')}
        </Label>
        <div className="grid sm:grid-cols-2 gap-4">
          <Label label="Reviewer's name" hint="As it shows on the site, e.g. Priya S.">
            <input className={inp} value={f.author_name} onChange={set('author_name')} maxLength={80} />{err('author_name')}
          </Label>
          <Label label="Their account email (optional)" hint="Shows Verified buyer if this customer bought the product.">
            <input className={inp} type="email" value={f.customer_email} onChange={set('customer_email')} />{err('customer_email')}
          </Label>
        </div>
        <div><span className="block text-xs text-gray-600 mb-1.5">Rating</span><StarInput value={f.rating} onChange={(n) => { setF({ ...f, rating: n }); setErrors({}) }} size={26} />{err('rating')}</div>
        <Label label="Title (optional)"><input className={inp} value={f.title} onChange={set('title')} maxLength={120} />{err('title')}</Label>
        <Label label="Review (optional)"><textarea className={inp} rows={4} value={f.body} onChange={set('body')} maxLength={2000} />{err('body')}</Label>
        {errors.non_field_errors && <p className="text-sm text-red-600">{[].concat(errors.non_field_errors).join(' ')}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btn} disabled={busy}>{busy ? 'Saving…' : review ? 'Save changes' : 'Add review'}</button>
        </div>
      </form>
    </Modal>
  )
}
export default function Reviews() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const search = useDebounced(q)
  const [shown, setShown] = useState('')
  const [rating, setRating] = useState('')
  const [page, setPage] = useState(1)
  const [del, setDel] = useState(null)
  const [form, setForm] = useState(null) // null, 'new' or the review being edited
  const { rows, count, loading, reload } = useAdminList('/admin/reviews/', { search, is_visible: shown, rating, page })
  useEffect(() => { setPage(1) }, [search, shown, rating])

  async function toggle(r) {
    try {
      await api(`/admin/reviews/${r.id}/`, { method: 'PATCH', body: { is_visible: !r.is_visible } })
      toast(r.is_visible ? 'Review hidden from the store' : 'Review shown in the store')
      reload()
    } catch (e) { toast(e.message, 'err') }
  }

  return (
    <Page title="Reviews" action={<button className={btn} onClick={() => setForm('new')}>+ Add review</button>}>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <SearchField className="w-full sm:w-72" label="Search reviews, products or customers" value={q} onChange={setQ} />
        <Segments label="Show" value={shown} onChange={setShown} options={[['', 'All'], ['true', 'Shown'], ['false', 'Hidden']]} />
        <Segments label="Rating" value={rating} onChange={setRating} options={[['', 'Any rating'], ...[5, 4, 3, 2, 1].map((n) => [String(n), `${n}★`])]} />
      </div>
      {loading && !rows.length ? <Spinner /> : (
        <>
          <Table head={['Product', 'Rating', 'Review', 'Reviewer', 'Date', 'Status', '']} empty={!rows.length && 'No reviews yet.'}>
            {rows.map((r) => (
              <tr key={r.id} className={`align-top ${r.is_visible ? '' : 'bg-gray-50 text-gray-500'}`}>
                <td className="px-4 py-3 min-w-[10rem]"><a href={`/products/${r.product_slug}#reviews`} target="_blank" rel="noreferrer" className="hover:underline">{r.product_name}</a></td>
                <td className="px-4 py-3 whitespace-nowrap"><Stars value={r.rating} size={14} /></td>
                <td className="px-4 py-3 min-w-[16rem] max-w-md">
                  {r.title && <p className="font-medium text-black">{r.title}</p>}
                  {r.body ? <p className="text-gray-600 line-clamp-3 whitespace-pre-line">{r.body}</p> : !r.title && <p className="text-gray-400">Rating only</p>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <p>{r.author}</p>{r.customer && <p className="text-xs text-gray-500">{r.customer}</p>}
                  <span className="mt-1 flex flex-wrap gap-1">
                    {r.verified && <Badge tone="on">Verified buyer</Badge>}
                    {r.added_by_staff && <Badge tone="off">Added by staff</Badge>}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{fmtDate(r.created_at)}</td>
                <td className="px-4 py-3"><Badge tone={r.is_visible ? 'on' : 'off'}>{r.is_visible ? 'Shown' : 'Hidden'}</Badge></td>
                <td className="px-4 py-3">
                  <div className="flex gap-2 justify-end">
                    {r.added_by_staff && <button className={`${btnGhost} !min-h-[36px] !py-1.5`} onClick={() => setForm(r)}>Edit</button>}
                    <button className={`${btnGhost} !min-h-[36px] !py-1.5 whitespace-nowrap`} onClick={() => toggle(r)}>{r.is_visible ? 'Hide' : 'Show'}</button>
                    <button className={`${btnGhost} !min-h-[36px] !py-1.5 text-red-600 hover:!border-red-600`} onClick={() => setDel(r)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={page} count={count} onPage={setPage} />
        </>
      )}
      {form && <ReviewForm review={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload() }} />}
      {del && (
        <Confirm title="Delete this review?" text={`${del.author}'s ${del.rating}-star review of ${del.product_name} will be removed for good. To take it off the store but keep it, hide it instead.`}
          onClose={() => setDel(null)} onConfirm={async () => {
            try { await api(`/admin/reviews/${del.id}/`, { method: 'DELETE' }); toast('Review deleted'); setDel(null); reload() } catch (e) { toast(e.message, 'err') }
          }} />
      )}
    </Page>
  )
}
