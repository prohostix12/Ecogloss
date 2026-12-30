import { useEffect, useState } from 'react'
import SearchField from '../components/SearchField.jsx'
import Select from '../components/Select.jsx'
import { api, money } from '../lib/api.js'
import { Badge, Confirm, Label, Modal, Page, Pager, Spinner, Table, btn, btnDanger, btnGhost, inp, useAdminList, useDebounced, useToast } from './ui.jsx'

// Headings most product pages use: one click adds the section, ready to fill in
const COMMON = ['How to use', 'Why use it', "What's included", 'Product information', 'Shipping']
const FORMAT_HINT = 'Formatting: **bold**, a line starting with "- " is a bullet, "1. " a numbered step, an empty line starts a new paragraph, [text](/page or https://…) is a link.'

/** The folding sections under the product (How to use, What's included…): add, edit, reorder, remove. */
function Sections({ value, onChange }) {
  const put = (i, k, v) => onChange(value.map((s, j) => (j === i ? { ...s, [k]: v } : s)))
  const move = (i, to) => { const next = [...value]; next.splice(to, 0, ...next.splice(i, 1)); onChange(next) }
  const add = (title = '') => onChange([...value, { title, body: '' }])
  const missing = COMMON.filter((t) => !value.some((s) => s.title.trim().toLowerCase() === t.toLowerCase()))
  const small = 'w-7 h-7 border border-gray-300 bg-white text-sm leading-none hover:bg-black hover:text-white disabled:opacity-30 disabled:pointer-events-none'
  return (
    <div>
      <p className="text-xs text-gray-600 mb-1">Product details sections <span className="text-gray-400">(shown under the product as sections a customer opens and closes)</span></p>
      <p className="text-xs text-gray-400 mb-3">{FORMAT_HINT}</p>
      <div className="space-y-3">
        {value.map((s, i) => (
          <div key={i} className="border border-gray-200 bg-white p-3 space-y-2">
            <div className="flex items-center gap-2">
              <input className={`${inp} flex-1`} required maxLength={120} placeholder="Heading, e.g. How to use" aria-label={`Section ${i + 1} heading`} value={s.title} onChange={(e) => put(i, 'title', e.target.value)} />
              <button type="button" className={small} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move section ${i + 1} up`} title="Move up">↑</button>
              <button type="button" className={small} disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move section ${i + 1} down`} title="Move down">↓</button>
              <button type="button" className={`${small} hover:!bg-red-600 hover:border-red-600`} onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove section ${i + 1}`} title="Remove">×</button>
            </div>
            <textarea className={inp} rows={4} maxLength={5000} placeholder={'Text for this section.\n- A bullet point\n1. A numbered step'} aria-label={`Section ${i + 1} text`} value={s.body} onChange={(e) => put(i, 'body', e.target.value)} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button type="button" className={btnGhost} onClick={() => add()} disabled={value.length >= 20}>+ Add section</button>
        {value.length < 20 && missing.map((t) => (
          <button key={t} type="button" onClick={() => add(t)} className="text-xs border border-dashed border-gray-400 rounded-full px-3 py-1.5 text-gray-600 hover:border-black hover:text-black">+ {t}</button>
        ))}
      </div>
    </div>
  )
}

const EMPTY = { name: '', category: '', tagline: '', description: '', featuresText: '', sections: [], size: '', price: '', compare_at_price: '', stock: 0, position: '', is_featured: false, is_active: true }

function ProductForm({ product, categories, total, onClose, onSaved }) {
  const toast = useToast()
  const editing = !!product?.id
  const [f, setF] = useState(() => product ? { ...EMPTY, ...product, compare_at_price: product.compare_at_price ?? '', featuresText: (product.features || []).join('\n'), sections: product.sections || [] } : { ...EMPTY, category: categories[0]?.id ?? '' })
  const [images, setImages] = useState(product?.images || [])
  const [queued, setQueued] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const upload = async (id, files) => {
    const fd = new FormData(); files.forEach((x) => fd.append('image', x))
    return api(`/admin/products/${id}/images/`, { method: 'POST', body: fd })
  }

  async function save(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const body = {
      name: f.name, category: Number(f.category), tagline: f.tagline, description: f.description, size: f.size,
      features: f.featuresText.split('\n').map((x) => x.trim()).filter(Boolean),
      sections: f.sections.map((x) => ({ title: x.title.trim(), body: x.body.trim() })),
      price: f.price, compare_at_price: f.compare_at_price === '' ? null : f.compare_at_price,
      stock: Number(f.stock), is_featured: f.is_featured, is_active: f.is_active,
    }
    if (f.position !== '' && Number(f.position) !== product?.position) body.position = Number(f.position)
    try {
      const saved = editing ? await api(`/admin/products/${product.id}/`, { method: 'PATCH', body }) : await api('/admin/products/', { method: 'POST', body })
      if (queued.length) await upload(saved.id, queued)
      toast(editing ? 'Product updated' : 'Product created'); onSaved()
    } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }

  async function addFiles(files) {
    if (!files.length) return
    if (!editing) return setQueued((q) => [...q, ...files])
    try { const p = await upload(product.id, files); setImages(p.images); toast('Image(s) uploaded') } catch (e) { toast(e.message, 'err') }
  }
  async function removeImage(id) {
    try { const p = await api(`/admin/products/${product.id}/images/${id}/`, { method: 'DELETE' }); setImages(p.images) } catch (e) { toast(e.message, 'err') }
  }

  async function moveImage(i, to) {
    const ids = images.map((im) => im.id)
    ids.splice(to, 0, ...ids.splice(i, 1))
    try { const p = await api(`/admin/products/${product.id}/images/order/`, { method: 'POST', body: { ids } }); setImages(p.images) } catch (e) { toast(e.message, 'err') }
  }

  return (
    <Modal title={editing ? 'Edit product' : 'New product'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Label label="Name"><input className={inp} required value={f.name} onChange={set('name')} /></Label>
          <Select caption="Category" label="Category" value={Number(f.category)} onChange={(category) => setF({ ...f, category })} options={categories.map((c) => [c.id, c.name])} />
          <Label label="Tagline" ><input className={inp} value={f.tagline} onChange={set('tagline')} /></Label>
          <Label label="Size" hint="e.g. 500 ml"><input className={inp} value={f.size} onChange={set('size')} /></Label>
          <Label label="Price (₹)"><input className={inp} type="number" min="0" step="0.01" required value={f.price} onChange={set('price')} /></Label>
          <Label label="Compare-at price (₹)" hint="Optional. Must be higher than the price; shows as a sale."><input className={inp} type="number" min="0" step="0.01" value={f.compare_at_price} onChange={set('compare_at_price')} /></Label>
          <Label label="Stock"><input className={inp} type="number" min="0" step="1" required value={f.stock} onChange={set('stock')} /></Label>
          <Label label="Position in store" hint={editing ? `1 shows first, ${total} shows last.` : '1 shows first. Leave empty to add it at the end.'}><input className={inp} type="number" min="1" step="1" required={editing && product.position != null} placeholder={editing ? '' : String(total + 1)} value={f.position ?? ''} onChange={set('position')} /></Label>
          <div className="flex items-end gap-6 pb-2 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-black w-4 h-4" checked={f.is_active} onChange={set('is_active')} /> Visible in store</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-black w-4 h-4" checked={f.is_featured} onChange={set('is_featured')} /> Featured</label>
          </div>
        </div>
        <Label label="Description" hint={FORMAT_HINT}><textarea className={inp} rows={6} value={f.description} onChange={set('description')} /></Label>
        <Label label="Highlights" hint="One bullet point per line."><textarea className={inp} rows={4} value={f.featuresText} onChange={set('featuresText')} /></Label>
        <Sections value={f.sections} onChange={(sections) => setF({ ...f, sections })} />

        <div>
          <p className="text-xs text-gray-600 mb-2">Images <span className="text-gray-400">(the first is the main photo, the second shows when a customer points at the product; JPG/PNG/WebP, max 8 MB each). Use square photos with a white or transparent background: product cards show only the product.</span></p>
          <div className="flex flex-wrap gap-3">
            {images.map((im, i) => (
              <div key={im.id} className="relative w-24 h-24 bg-white border border-gray-200">
                <img src={im.image} alt="" className="w-full h-full object-cover" />
                <button type="button" onClick={() => removeImage(im.id)} aria-label="Remove image" className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black text-white text-sm leading-none hover:bg-red-600">×</button>
                {i > 0 && <button type="button" onClick={() => moveImage(i, i - 1)} aria-label={`Move image ${i + 1} earlier`} title="Move earlier" className="absolute bottom-1 left-1 w-6 h-6 bg-white/90 border border-gray-300 text-sm leading-none hover:bg-black hover:text-white">←</button>}
                {i < images.length - 1 && <button type="button" onClick={() => moveImage(i, i + 1)} aria-label={`Move image ${i + 1} later`} title="Move later" className="absolute bottom-1 right-1 w-6 h-6 bg-white/90 border border-gray-300 text-sm leading-none hover:bg-black hover:text-white">→</button>}
              </div>
            ))}
            {queued.map((file, i) => (
              <div key={i} className="relative w-24 h-24 bg-white border border-dashed border-gray-400">
                <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover opacity-80" />
                <button type="button" onClick={() => setQueued(queued.filter((_, j) => j !== i))} aria-label="Remove" className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black text-white text-sm leading-none">×</button>
              </div>
            ))}
            <label className="w-24 h-24 border border-dashed border-gray-400 bg-white flex flex-col items-center justify-center text-xs text-gray-500 cursor-pointer hover:border-black hover:text-black transition-colors">
              <span className="text-2xl leading-none mb-1">+</span>Add
              <input type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles([...e.target.files]); e.target.value = '' }} />
            </label>
          </div>
        </div>

        {err && <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{err}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btn} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create product'}</button>
        </div>
      </form>
    </Modal>
  )
}

// Drag handle, arrows and a number to type: three ways to set where a product shows in the store
function Position({ product, last, canDrag, busy, onMove, onGrab }) {
  const [n, setN] = useState(product.position)
  useEffect(() => setN(product.position), [product.position])
  const commit = () => {
    const to = Math.min(last, Math.max(1, Math.round(Number(n)) || product.position))
    setN(to)
    if (to !== product.position) onMove(product, to)
  }
  const arrow = 'w-7 h-5 flex items-center justify-center text-gray-600 hover:text-black hover:bg-gray-200 disabled:opacity-25 disabled:pointer-events-none'
  return (
    <div className="flex items-center gap-1.5">
      <span draggable={canDrag && !busy} onDragStart={(e) => onGrab(e, product)} aria-hidden title={canDrag ? 'Drag to reorder' : 'Clear the search and filters to drag'}
        className={`px-1 text-lg leading-none select-none ${canDrag ? 'cursor-grab text-gray-400 hover:text-black' : 'text-gray-200'}`}>⠿</span>
      <input className="w-12 border border-gray-300 bg-white px-1.5 py-1 text-center text-sm rounded-md outline-none focus:border-accent-dark focus:ring-2 focus:ring-accent/30" inputMode="numeric" aria-label={`Position of ${product.name}`}
        value={n} disabled={busy} onChange={(e) => setN(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      <span className="flex flex-col">
        <button className={arrow} disabled={busy || product.position <= 1} aria-label={`Move ${product.name} up`} onClick={() => onMove(product, product.position - 1)}><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden><path d="M1 7l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button>
        <button className={arrow} disabled={busy || product.position >= last} aria-label={`Move ${product.name} down`} onClick={() => onMove(product, product.position + 1)}><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg></button>
      </span>
    </div>
  )
}

export default function Products() {
  const toast = useToast()
  const [q, setQ] = useState(''); const search = useDebounced(q)
  const [category, setCategory] = useState(''); const [active, setActive] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null) // null | 'new' | product
  const [deleting, setDeleting] = useState(null)
  const cats = useAdminList('/admin/categories/')
  const { rows, count, loading, reload } = useAdminList('/admin/products/', { search, category, is_active: active, page, ordering: 'position' })
  const { count: total } = useAdminList('/admin/products/', { tick: count }) // all products, whatever is filtered here
  const filtered = !!(search || category || active)
  const [moving, setMoving] = useState(false)
  const [grabbed, setGrabbed] = useState(null)
  const [over, setOver] = useState(null)
  useEffect(() => { setPage(1) }, [search, category, active])

  const toggle = async (p, field) => {
    try { await api(`/admin/products/${p.id}/`, { method: 'PATCH', body: { [field]: !p[field] } }); reload() } catch (e) { toast(e.message, 'err') }
  }

  const move = async (p, position) => {
    setMoving(true)
    try { await api(`/admin/products/${p.id}/`, { method: 'PATCH', body: { position } }); toast(`${p.name} moved to position ${position}`); reload() }
    catch (e) { toast(e.message, 'err') } finally { setMoving(false) }
  }
  const grab = (e, p) => {
    setGrabbed(p)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', p.name)
    e.dataTransfer.setDragImage(e.currentTarget.closest('tr'), 20, 20)
  }
  const drop = (target) => {
    if (grabbed && grabbed.id !== target.id) move(grabbed, target.position)
    setGrabbed(null); setOver(null)
  }

  return (
    <Page title="Products" action={<button className={btn} disabled={!cats.rows.length} onClick={() => setEditing('new')}>+ New product</button>}>
      {!cats.loading && !cats.rows.length && <p className="mb-4 text-sm bg-amber-50 border border-amber-200 px-4 py-3">Create a category first (Categories page) before adding products.</p>}
      <div className="flex flex-wrap gap-3 mb-4">
        <SearchField className="w-full sm:w-72" label="Search products" value={q} onChange={setQ} />
        <Select className="flex-1 sm:flex-none sm:w-52" label="Category" value={category} onChange={setCategory} options={[['', 'All categories'], ...cats.rows.map((c) => [c.id, c.name])]} />
        <Select className="flex-1 sm:flex-none sm:w-44" label="Visibility" value={active} onChange={setActive} options={[['', 'Any visibility'], ['true', 'Visible'], ['false', 'Hidden']]} />
      </div>
      <p className="mb-3 text-xs text-gray-500">Products show in the store in this order. {filtered ? 'Clear the search and filters to drag them, or type a position.' : 'Drag a row by its handle, use the arrows, or type a position.'}</p>
      {loading && !rows.length ? <Spinner /> : (
        <>
          <Table head={['Position', '', 'Product', 'Category', 'Price', 'Stock', 'Status', '']} empty={!rows.length && 'No products found.'}>
            {rows.map((p) => (
              <tr key={p.id} onDragOver={(e) => { if (grabbed) { e.preventDefault(); setOver(p.id) } }} onDrop={(e) => { e.preventDefault(); drop(p) }} onDragEnd={() => { setGrabbed(null); setOver(null) }}
                className={grabbed?.id === p.id ? 'opacity-40' : over === p.id && grabbed ? (grabbed.position > p.position ? 'shadow-[inset_0_3px_0_#8BC34A]' : 'shadow-[inset_0_-3px_0_#8BC34A]') : 'hover:bg-gray-50'}>
                <td className="pl-3 py-2 w-28"><Position product={p} last={total || Infinity} canDrag={!filtered} busy={moving} onMove={move} onGrab={grab} /></td>
                <td className="pl-4 py-2 w-14"><div className="w-10 h-10 bg-gray-100 overflow-hidden">{p.images[0] && <img src={p.images[0].image} alt="" className="w-full h-full object-cover" />}</div></td>
                <td className="px-4 py-3"><button className="text-left hover:underline" onClick={() => setEditing(p)}>{p.name}</button><p className="text-xs text-gray-500">{p.size}</p></td>
                <td className="px-4 py-3 text-gray-600">{p.category_name}</td>
                <td className="px-4 py-3 whitespace-nowrap">{money(p.price)}{p.compare_at_price && <span className="ml-2 text-xs text-gray-400 line-through">{money(p.compare_at_price)}</span>}</td>
                <td className="px-4 py-3">{p.stock <= 10 ? <Badge tone="warn">{p.stock}</Badge> : p.stock}</td>
                <td className="px-4 py-3 whitespace-nowrap space-x-1.5">
                  <button onClick={() => toggle(p, 'is_active')} title="Toggle visibility"><Badge tone={p.is_active ? 'on' : 'off'}>{p.is_active ? 'Visible' : 'Hidden'}</Badge></button>
                  <button onClick={() => toggle(p, 'is_featured')} title="Toggle featured"><Badge tone={p.is_featured ? 'new' : 'off'}>{p.is_featured ? '★ Featured' : 'Featured'}</Badge></button>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button className="text-sm underline underline-offset-4 mr-4" onClick={() => setEditing(p)}>Edit</button>
                  <button className="text-sm text-red-600 underline underline-offset-4" onClick={() => setDeleting(p)}>Delete</button>
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={page} count={count} onPage={setPage} />
        </>
      )}
      {editing && <ProductForm product={editing === 'new' ? null : editing} categories={cats.rows} total={total} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      {deleting && (
        <Confirm title="Delete product" text={`Delete "${deleting.name}" permanently? Past orders keep their line items. To just remove it from the store, hide it instead.`}
          onConfirm={async () => { try { await api(`/admin/products/${deleting.id}/`, { method: 'DELETE' }); toast('Product deleted'); setDeleting(null); reload() } catch (e) { toast(e.message, 'err'); setDeleting(null) } }}
          onClose={() => setDeleting(null)} />
      )}
    </Page>
  )
}
