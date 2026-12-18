import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SearchField from '../components/SearchField.jsx'
import Segments from '../components/Segments.jsx'
import Select from '../components/Select.jsx'
import { api, money } from '../lib/api.js'
import { Badge, Confirm, Modal, Page, Pager, Spinner, Table, btn, fmtDateTime, useAdminList, useDebounced, useToast } from './ui.jsx'

const STATUSES = ['awaiting', 'pending', 'paid', 'shipped', 'delivered', 'cancelled']

const NAMES = { awaiting: 'Awaiting payment', pending: 'Pending', paid: 'Paid', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' }

function OrderModal({ id, onClose, onChanged }) {
  const toast = useToast()
  const [o, setO] = useState(null)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  useEffect(() => { api(`/admin/orders/${id}/`).then((d) => { setO(d); setStatus(d.status) }).catch((e) => { toast(e.message, 'err'); onClose() }) }, [id]) // eslint-disable-line

  const apply = async () => {
    setBusy(true)
    try { const d = await api(`/admin/orders/${id}/`, { method: 'PATCH', body: { status } }); setO(d); toast(`Order #${id} marked ${d.status}`); onChanged(); setConfirmCancel(false) }
    catch (e) { toast(e.message, 'err') } finally { setBusy(false) }
  }
  const locked = o?.status === 'cancelled'

  return (
    <Modal title={`Order #${id}`} onClose={onClose} wide>
      {!o ? <Spinner /> : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div><Badge tone={o.status}>{o.status}</Badge><span className="ml-3 text-gray-500">{fmtDateTime(o.created_at)}</span></div>
            <div className="flex gap-2">
              <Select label="Order status" className="w-48" value={status} disabled={locked} onChange={setStatus} options={STATUSES.filter((s) => s !== 'awaiting' || o.status === 'awaiting').map((s) => [s, NAMES[s]])} />
              <button className={btn} disabled={busy || locked || status === o.status} onClick={() => (status === 'cancelled' ? setConfirmCancel(true) : apply())}>Update</button>
            </div>
          </div>
          {o.paid_at && locked && <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3">The customer paid online for this cancelled order. Refund payment {o.payment_id} in your Razorpay dashboard if you haven't already.</p>}
          {o.status === 'awaiting' && <p className="text-xs text-gray-500">The customer hasn't finished paying online. This updates by itself, or cancels after about 30 minutes. Don't ship it yet.</p>}
          {locked && <p className="text-xs text-gray-500">Cancelled orders can't be re-opened. Stock was returned to inventory.</p>}
          <div className="grid sm:grid-cols-2 gap-6">
            <div><p className="label mb-2">Customer</p><p>{o.full_name}</p><a className="underline underline-offset-4" href={`mailto:${o.email}`}>{o.email}</a>{o.phone && <p>{o.phone}</p>}{o.account_email ? <p className="text-xs text-gray-500 mt-1">Account: {o.account_email}</p> : <p className="text-xs text-gray-500 mt-1">Guest checkout</p>}</div>
            <div><p className="label mb-2">Ship to</p><p>{o.address}</p><p>{[o.city, o.state].filter(Boolean).join(', ')} {o.postal_code}</p><p>{o.country}</p><p className="text-xs text-gray-500 mt-1">Payment: {o.payment_method === 'cod' ? 'Cash on delivery' : o.paid_at ? `Paid online ${fmtDateTime(o.paid_at)} (${o.payment_id})` : 'Online, not paid'}</p></div>
          </div>
          <div>
            <p className="label mb-2">Items</p>
            <div className="bg-white border border-gray-200 divide-y divide-gray-100">
              {o.items.map((i) => <div key={i.id} className="flex justify-between px-4 py-3"><span>{i.name} <span className="text-gray-500">× {i.quantity}</span></span><span>{money(i.line_total)}</span></div>)}
              <div className="flex justify-between px-4 py-2 text-gray-600"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
              <div className="flex justify-between px-4 py-2 text-gray-600"><span>Shipping</span><span>{Number(o.shipping) ? money(o.shipping) : 'Free'}</span></div>
              <div className="flex justify-between px-4 py-3 font-medium"><span>Total</span><span>{money(o.total)}</span></div>
            </div>
          </div>
        </div>
      )}
      {confirmCancel && <Confirm title="Cancel this order?" text="The items will be returned to stock and the order can't be re-opened." confirmLabel="Cancel order" onClose={() => setConfirmCancel(false)} onConfirm={apply} />}
    </Modal>
  )
}

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const openId = params.get('open')
  const [q, setQ] = useState(''); const search = useDebounced(q)
  const [page, setPage] = useState(1)
  const { rows, count, loading, reload } = useAdminList('/admin/orders/', { status, search, page })
  useEffect(() => { setPage(1) }, [status, search])
  const setStatus = (s) => { const n = new URLSearchParams(params); s ? n.set('status', s) : n.delete('status'); setParams(n, { replace: true }) }
  const open = (id) => { const n = new URLSearchParams(params); id ? n.set('open', id) : n.delete('open'); setParams(n, { replace: true }) }

  return (
    <Page title="Orders">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Segments label="Order status" value={status} onChange={setStatus} options={[['', 'All'], ...STATUSES.map((s) => [s, NAMES[s]])]} />
        <SearchField className="w-full sm:w-64 xl:ml-auto" label="Search orders" placeholder="Name, email or order no." value={q} onChange={setQ} />
      </div>
      {loading && !rows.length ? <Spinner /> : (
        <>
          <Table head={['Order', 'Date', 'Customer', 'Items', 'Status', 'Total']} empty={!rows.length && 'No orders found.'}>
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => open(o.id)}>
                <td className="px-4 py-3"><button className="underline underline-offset-4" onClick={(e) => { e.stopPropagation(); open(o.id) }}>#{o.id}</button></td>
                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDateTime(o.created_at)}</td>
                <td className="px-4 py-3">{o.full_name}<p className="text-xs text-gray-500">{o.email}</p></td>
                <td className="px-4 py-3">{o.item_count}</td>
                <td className="px-4 py-3"><Badge tone={o.status}>{o.status}</Badge></td>
                <td className="px-4 py-3 whitespace-nowrap">{money(o.total)}</td>
              </tr>
            ))}
          </Table>
          <Pager page={page} count={count} onPage={setPage} />
        </>
      )}
      {openId && <OrderModal id={openId} onClose={() => open(null)} onChanged={reload} />}
    </Page>
  )
}
