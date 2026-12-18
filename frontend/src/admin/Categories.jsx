import { useState } from 'react'
import { api } from '../lib/api.js'
import { Card, Confirm, Page, Spinner, btn, btnGhost, inp, useAdminList, useToast } from './ui.jsx'

export default function Categories() {
  const toast = useToast()
  const { rows, loading, reload } = useAdminList('/admin/categories/')
  const [name, setName] = useState('')
  const [edit, setEdit] = useState(null) // {id, name}
  const [del, setDel] = useState(null)

  const run = async (fn, ok) => { try { await fn(); toast(ok); reload() } catch (e) { toast(e.message, 'err') } }

  return (
    <Page title="Categories">
      <Card className="p-5 mb-4">
        <form className="flex gap-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; run(async () => { await api('/admin/categories/', { method: 'POST', body: { name: name.trim() } }); setName('') }, 'Category added') }}>
          <input className={inp} placeholder="New category name" aria-label="New category name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className={btn}>Add</button>
        </form>
      </Card>
      {loading ? <Spinner /> : (
        <Card className="divide-y divide-gray-100">
          {rows.length === 0 && <p className="p-8 text-center text-gray-500">No categories yet.</p>}
          {rows.map((c) => (
            <div key={c.id} className="flex items-center gap-4 px-5 py-3.5">
              {edit?.id === c.id ? (
                <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/admin/categories/${c.id}/`, { method: 'PATCH', body: { name: edit.name } }); setEdit(null) }, 'Category renamed') }}>
                  <input autoFocus className={inp} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                  <button className={btn}>Save</button><button type="button" className={btnGhost} onClick={() => setEdit(null)}>Cancel</button>
                </form>
              ) : (
                <>
                  <div className="flex-1"><p className="text-sm">{c.name}</p><p className="text-xs text-gray-500">/{c.slug} · {c.product_count} product{c.product_count === 1 ? '' : 's'}</p></div>
                  <button className="text-sm underline underline-offset-4" onClick={() => setEdit({ id: c.id, name: c.name })}>Rename</button>
                  <button className="text-sm text-red-600 underline underline-offset-4" onClick={() => setDel(c)}>Delete</button>
                </>
              )}
            </div>
          ))}
        </Card>
      )}
      <p className="text-xs text-gray-500 mt-3">A category can only be deleted when it has no products. Renaming keeps the existing URL slug.</p>
      {del && <Confirm title="Delete category" text={`Delete "${del.name}"?`} onClose={() => setDel(null)} onConfirm={async () => { await run(() => api(`/admin/categories/${del.id}/`, { method: 'DELETE' }), 'Category deleted'); setDel(null) }} />}
    </Page>
  )
}
