import { useEffect, useState } from 'react'
import { freeShippingText } from '../context/SettingsContext.jsx'
import { api } from '../lib/api.js'
import { Card, Label, Page, Spinner, btn, inp, useToast } from './ui.jsx'

export default function Settings() {
  const toast = useToast()
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  useEffect(() => { api('/admin/settings/').then(setF).catch((e) => toast(e.message, 'err')) }, []) // eslint-disable-line
  if (!f) return <Spinner />
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault(); setBusy(true); setErrors({})
    try { setF(await api('/admin/settings/', { method: 'PUT', body: f })); toast('Settings saved — live on the store now') }
    catch (err) { setErrors(err.data || {}); toast(err.message, 'err') } finally { setBusy(false) }
  }

  return (
    <Page title="Settings">
      <form onSubmit={save} className="space-y-4 max-w-2xl">
        <Card className="p-6">
          <p className="text-sm mb-1">Shipping</p><p className="text-xs text-gray-500 mb-5">Applied to every new order at checkout.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <Label label="Shipping charge per order (₹)"><input className={inp} type="number" min="0" step="0.01" required value={f.flat_shipping} onChange={set('flat_shipping')} /></Label>
          </div>
          <label className="mt-6 flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#6f9f35]" checked={!!f.free_shipping} onChange={(e) => setF({ ...f, free_shipping: e.target.checked })} />
            <span><span className="block text-sm">Offer free shipping</span><span className="block text-xs text-gray-500 mt-0.5">Orders whose subtotal is in the range below ship free. Everyone else pays the charge above.</span></span>
          </label>
          {f.free_shipping && (
            <div className="mt-4 pl-7">
              <div className="grid sm:grid-cols-2 gap-4">
                <Label label="Free from (₹)" hint="Lowest subtotal that ships free. 0 means every order."><input className={inp} type="number" min="0" step="0.01" required value={f.free_shipping_over} onChange={set('free_shipping_over')} /></Label>
                <Label label="Up to (₹, optional)" hint="Leave empty for no upper limit."><input className={inp} type="number" min="0" step="0.01" value={f.free_shipping_upto ?? ''} onChange={(e) => setF({ ...f, free_shipping_upto: e.target.value === '' ? null : e.target.value })} /></Label>
              </div>
              {errors.free_shipping_upto && <p className="mt-2 text-xs text-red-600">{[].concat(errors.free_shipping_upto).join(' ')}</p>}
              <p className="mt-4 text-sm bg-canvas border border-gray-200 px-4 py-3">Customers will see: <span className="font-medium">{freeShippingText({ free_shipping: true, free_shipping_over: Number(f.free_shipping_over || 0), free_shipping_upto: f.free_shipping_upto == null || f.free_shipping_upto === '' ? null : Number(f.free_shipping_upto) })}.</span></p>
            </div>
          )}
        </Card>
        <Card className="p-6">
          <p className="text-sm mb-1">Contact details</p><p className="text-xs text-gray-500 mb-5">Shown in the website footer and on the Contact page.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <Label label="Email"><input className={inp} type="email" required value={f.contact_email} onChange={set('contact_email')} /></Label>
            <Label label="Phone"><input className={inp} required value={f.contact_phone} onChange={set('contact_phone')} /></Label>
            <div className="sm:col-span-2"><Label label="Business hours"><input className={inp} required value={f.business_hours} onChange={set('business_hours')} /></Label></div>
          </div>
        </Card>
        <button className={btn} disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
      </form>
    </Page>
  )
}
