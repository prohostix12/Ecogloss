import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import CartGone from '../components/CartGone.jsx'
import DemoPayment from '../components/DemoPayment.jsx'
import Select from '../components/Select.jsx'
import { useShipping } from '../components/Summary.jsx'
import { ErrorBox } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart, useCartCheck } from '../context/CartContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import { api, money } from '../lib/api.js'
import { locate } from '../lib/location.js'
import MapPicker from '../components/MapPicker.jsx'
import { payWithRazorpay } from '../lib/payments.js'
import { STATES } from '../lib/states.js'

const EMPTY = { email: '', phone: '', full_name: '', address: '', area: '', postal_code: '', city: '', state: '' }

const RULES = {
  email: (v) => /^\S+@\S+\.\S+$/.test(v) || 'Enter a valid email address.',
  phone: (v) => /^[6-9]\d{9}$/.test(v) || 'Enter a valid 10-digit mobile number.',
  full_name: (v) => v.trim().length > 1 || 'Enter the name of the person receiving the order.',
  address: (v) => v.trim().length > 4 || 'Enter your house number, building and street.',
  postal_code: (v) => /^[1-9]\d{5}$/.test(v) || 'Enter a valid 6-digit PIN code.',
  city: (v) => v.trim().length > 1 || 'Enter your city or district.',
  state: (v) => !!v || 'Choose your state.',
}

const NO_SUCH_PIN = "This PIN code doesn't exist. Please check it."
const NO_DELIVERY = "Sorry, we don't deliver to this PIN code yet."
const pinAnswers = new Map() // pin -> { city, states, deliverable }, or null when there is no such code
const pinProblem = (pin) => { const a = pinAnswers.get(pin); return a === null ? NO_SUCH_PIN : a && !a.deliverable ? NO_DELIVERY : '' }

// Look a PIN code up once. Undefined means we couldn't ask; the server checks again when the order is placed.
async function findPin(pin) {
  if (!pinAnswers.has(pin)) {
    try { pinAnswers.set(pin, await api(`/orders/pincode/${pin}/`, { auth: false })) } catch (e) {
      if (e.status !== 404) return undefined
      pinAnswers.set(pin, null)
    }
  }
  return pinAnswers.get(pin)
}

const STATE_OPTIONS = [['', 'Select'], ...STATES.map((s) => [s, s])]

const digits = (max) => (v) => v.replace(/\D/g, '').slice(0, max)
// Keep the 10 digits of an Indian mobile, however it was typed, pasted or saved
const mobile = (v) => { const d = v.replace(/\D/g, ''); return (d.length > 10 ? d.replace(/^(?:91|0)/, '') : d).slice(0, 10) }

function Section({ title, aside, children }) {
  return (
    <section className="px-5 sm:px-7 py-6 border-t border-gray-200 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2 className="text-lg font-medium tracking-tight">{title}</h2>
        {aside && <p className="text-sm text-gray-600 truncate">{aside}</p>}
      </div>
      {children}
    </section>
  )
}

// Field with its label inside: the label moves up to make room once there is something in the box
function Input({ label, error, prefix, className = '', ...props }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className={`relative flex h-[52px] rounded-lg border bg-white transition-[border-color,box-shadow] focus-within:ring-2 ${error ? 'border-red-500 ring-red-500/20' : 'border-gray-300 ring-accent/30 hover:border-gray-400 focus-within:!border-accent-dark'}`}>
        {prefix && <span className="pl-3.5 pt-[23px] text-[15px] leading-5 text-gray-600">{prefix}</span>}
        <input placeholder=" " aria-invalid={!!error} aria-describedby={error ? `${props.id}-note` : undefined} {...props}
          className={`peer flex-1 min-w-0 rounded-lg bg-transparent pt-[18px] text-[15px] outline-none ${prefix ? 'pl-2 pr-3.5' : 'px-3.5'}`} />
        <label htmlFor={props.id} className={`absolute left-3.5 pointer-events-none origin-left transition-all duration-150 ${error ? 'text-red-600' : 'text-gray-500'} ${prefix ? 'top-[7px] text-xs' : 'top-[7px] text-xs peer-[:placeholder-shown:not(:focus)]:top-[15px] peer-[:placeholder-shown:not(:focus)]:text-[15px]'}`}>{label}</label>
      </div>
      {error && <p id={`${props.id}-note`} className="mt-1.5 text-[13px] text-red-600">{error}</p>}
    </div>
  )
}

// Finds the customer on a map, lets them put the pin on their building, then fills the address from that spot.
// `onFill` gets the fields found there; the house number is always left to them.
function LocateButton({ onFill }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null) // { text, bad, source }
  const [start, setStart] = useState(null) // where the map opens: { lat, lng, accuracy }
  const run = async () => {
    setBusy(true); setNote(null)
    try { setStart(await locate()) } catch (err) { setNote({ bad: true, text: err.message }) } finally { setBusy(false) }
  }
  const confirmed = (found) => {
    setStart(null)
    const fields = Object.fromEntries(['area', 'city', 'state', 'postal_code'].filter((k) => found[k]).map((k) => [k, found[k]]))
    onFill(fields)
    const missing = [!fields.postal_code && 'PIN code', !fields.city && 'city', !fields.state && 'state'].filter(Boolean)
    setNote({ source: found.source, text: `Filled in from the pin. Add your house or flat number${missing.length ? `, and your ${missing.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ''}.` })
  }
  return (
    <div className="mb-4">
      <button type="button" onClick={run} disabled={busy} className="h-11 w-full sm:w-auto px-4 rounded-lg border border-accent-dark text-[15px] font-medium inline-flex items-center justify-center gap-2.5 transition-colors hover:bg-accent/10 disabled:opacity-70">
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className={`text-accent-dark ${busy ? 'animate-pulse' : ''}`}><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="9" cy="9" r="5.2" /><path d="M9 1v2.4M9 14.6V17M1 9h2.4M14.6 9H17" /></g><circle cx="9" cy="9" r="2" fill="currentColor" /></svg>
        {busy ? 'Finding you…' : 'Use my current location'}
      </button>
      <div role="status" className="empty:hidden mt-2.5 text-[13px]">
        {busy && <p className="text-gray-600">Allow location if your browser asks. It's only used to fill in your address, and isn't saved.</p>}
        {note && <p className={note.bad ? 'text-red-600' : 'text-gray-700'}>{note.text}{' '}
          {note.source === 'OpenStreetMap' && <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-gray-500 underline underline-offset-2 whitespace-nowrap">© OpenStreetMap</a>}
          {note.source === 'Google' && <span className="text-gray-500 whitespace-nowrap">Powered by Google</span>}</p>}
      </div>
      {start && <MapPicker start={start} onConfirm={confirmed} onClose={() => setStart(null)} />}
    </div>
  )
}

function Method({ id, chosen, onChoose, title, note, icon, children }) {
  const on = chosen === id
  return (
    <div className={`rounded-lg border transition-colors ${on ? 'border-accent-dark bg-accent/10' : 'border-gray-300 hover:border-gray-400'}`}>
      <label className="flex items-center gap-3 px-4 py-3.5 cursor-pointer">
        <input type="radio" name="payment" value={id} checked={on} onChange={() => onChoose(id)} className="w-[18px] h-[18px] flex-shrink-0 accent-accent-dark" />
        <span className="flex-1 min-w-0 text-[15px]">{title}<span className="block text-[13px] text-gray-600">{note}</span></span>
        {icon}
      </label>
      {on && children}
    </div>
  )
}

// Ways to pay online, named as Razorpay names them
const WAYS = [
  ['upi', 'UPI', 'GPay, PhonePe, Paytm', <path key="i" d="M5 2.5h8v15H5zM8 15h2M7.5 8.5l2 2 3-4" />],
  ['card', 'Card', 'Credit or debit', <path key="i" d="M1.5 4.5h15v11h-15zM1.5 8h15M4 12.5h4" />],
  ['netbanking', 'Net banking', 'All major banks', <path key="i" d="M2 8l7-4.5L16 8zM4 8v6M7.5 8v6M10.5 8v6M14 8v6M2 16.5h14" />],
  ['wallet', 'Wallet', 'Mobile wallets', <path key="i" d="M2 5.5h13.5v10H2zM2 5.5l10-3v3M12 10.5h3.5" />],
]
const wayName = (way) => ({ upi: 'UPI', card: 'card', netbanking: 'net banking', wallet: 'wallet' })[way]

function Ways({ value, onChange }) {
  return (
    <fieldset className="px-4 pb-4">
      <legend className="sr-only">How would you like to pay online?</legend>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5">
        {WAYS.map(([id, name, note, icon]) => (
          <label key={id} className={`relative flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2.5 cursor-pointer transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-dark ${value === id ? 'border-accent-dark ring-1 ring-accent-dark' : 'border-gray-300 hover:border-gray-400'}`}>
            <input type="radio" name="way" value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            <svg width="18" height="19" viewBox="0 0 18 19" aria-hidden className={`flex-shrink-0 ${value === id ? 'text-accent-dark' : 'text-gray-500'}`} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
            <span className="min-w-0 text-sm leading-tight">{name}<span className="block text-[11px] text-gray-500 mt-0.5">{note}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Lines({ lines }) {
  return (
    <ul className="space-y-4">
      {lines.map((l) => (
        <li key={l.id} className="flex gap-4">
          <span className="relative w-16 h-16 flex-shrink-0 rounded-lg bg-canvas border border-gray-200">
            {l.image && <img src={l.image} alt="" className="w-full h-full rounded-lg object-cover" />}
            <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-gray-700 text-white text-[11px] flex items-center justify-center" aria-hidden>{l.quantity}</span>
          </span>
          <span className="flex-1 min-w-0 text-sm">
            {l.name}
            <span className="block text-xs text-gray-500 mt-0.5">{[l.size, `Qty ${l.quantity}`].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="text-sm whitespace-nowrap">{money(l.price * l.quantity)}</span>
        </li>
      ))}
    </ul>
  )
}

function Totals({ subtotal, shipping }) {
  return (
    <dl className="space-y-2.5 text-sm">
      <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd>{money(subtotal)}</dd></div>
      <div className="flex justify-between"><dt className="text-gray-600">Shipping</dt><dd>{shipping ? money(shipping) : 'Free'}</dd></div>
      <div className="flex justify-between items-baseline border-t border-gray-200 pt-4 !mt-4 font-medium"><dt className="text-base">Total</dt><dd className="text-xl">{money(subtotal + shipping)}</dd></div>
    </dl>
  )
}

export default function Checkout() {
  const { lines, subtotal, clear, remove } = useCart()
  const checking = useCartCheck()
  const { user, setLoginOpen } = useAuth()
  const navigate = useNavigate()
  const form = useRef(null)
  const placed = useRef(false)
  const [f, setF] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState(false)
  const { shipping } = useShipping(subtotal)
  const { online_payment } = useSettings()
  const [picked, setMethod] = useState(null)
  const method = picked || (online_payment ? 'online' : 'cod')
  const [way, setWay] = useState('upi')
  const attempt = useRef(null) // an online order that has been created but not paid yet
  const [demo, setDemo] = useState(null)

  // Fill in what we know about a signed-in customer, without touching anything already typed
  useEffect(() => {
    if (!user) return
    let alive = true
    const fill = (known) => setF((now) => Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v || known[k] || ''])))
    fill({ email: user.email, full_name: [user.first_name, user.last_name].filter(Boolean).join(' '), phone: mobile(user.phone || '') })
    api('/orders/').then(([last]) => {
      if (alive && last) fill({ ...last, phone: mobile(last.phone), postal_code: RULES.postal_code(last.postal_code) === true ? last.postal_code : '' })
    }).catch(() => {})
    return () => { alive = false }
  }, [user])

  // Once six digits are in: say so if there's no such PIN code, otherwise fill in the city and state it belongs to
  const autoCity = useRef('')
  const pin = f.postal_code
  useEffect(() => {
    if (pin.length !== 6) return
    let alive = true
    findPin(pin).then((found) => {
      if (!alive || found === undefined) return
      setErrors((now) => ({ ...now, postal_code: pinProblem(pin), ...(found?.city ? { city: '' } : {}), ...(found?.states.length ? { state: '' } : {}) }))
      if (!found) return
      const filled = autoCity.current
      if (found.city) autoCity.current = found.city
      setF((now) => {
        const elsewhere = now.state && found.states.length > 0 && !found.states.includes(now.state)
        // Keep a city the customer typed, unless this PIN code is in a different state altogether
        const city = found.city && (!now.city || now.city === filled || elsewhere) ? found.city : now.city
        return { ...now, city, state: !found.states.length || found.states.includes(now.state) ? now.state : found.states[0] }
      })
    })
    return () => { alive = false }
  }, [pin])

  if (!lines.length) return placed.current ? null : <Navigate to="/cart" replace />

  const buyable = lines.filter((l) => !l.unavailable)
  if (!buyable.length) return <CartGone />
  const gone = lines.filter((l) => l.unavailable)
  const count = buyable.reduce((n, l) => n + l.quantity, 0)

  const test = (k, v) => {
    if (k === 'postal_code' && pinProblem(v)) return pinProblem(v)
    const r = RULES[k]?.(v)
    return typeof r === 'string' ? r : ''
  }
  const bind = (k, clean = (v) => v) => ({
    id: `checkout-${k}`, name: k, value: f[k], error: errors[k],
    onChange: (e) => { const v = clean(e.target.value); setF({ ...f, [k]: v }); if (errors[k]) setErrors({ ...errors, [k]: test(k, v) }) },
    onBlur: () => f[k] && setErrors((all) => ({ ...all, [k]: test(k, f[k]) })),
  })
  const fillFromLocation = (fields) => {
    // Replace the old place completely, so a saved address in another city can't get mixed with this one
    const moved = f.city && fields.city && f.city.trim().toLowerCase() !== fields.city.toLowerCase()
    setF((now) => ({ ...now, ...(moved ? { address: '' } : {}), area: '', postal_code: '', city: '', state: '', ...fields }))
    setErrors((now) => Object.fromEntries(Object.entries(now).filter(([k]) => !(k in fields))))
    if (!f.address || moved) form.current?.elements.address.focus()
  }
  const show = (found) => {
    setErrors(found)
    const first = Object.keys(EMPTY).find((k) => found[k])
    if (first) form.current.elements[first]?.focus()
  }

  const finish = (order) => {
    placed.current = true // the cart empties now, but that must not send them back to the cart page
    clear()
    navigate('/order-success', { replace: true, state: { order } })
  }

  // Create the online order, or carry on with the one from a moment ago if nothing has changed since
  async function payOnline(body) {
    const key = JSON.stringify(body)
    const last = attempt.current
    if (last) {
      const token = last.order.payment.token
      const now = await api(`/orders/${last.order.id}/${last.key === key ? 'pay' : 'abandon'}/`, { method: 'POST', body: { token } })
      if (now.paid_at) return finish(now) // it did go through after all
      if (last.key !== key || now.status !== 'awaiting') attempt.current = null
    }
    attempt.current ??= { key, order: await api('/orders/', { method: 'POST', body }) }
    const { order } = attempt.current
    const { payment } = order
    const result = payment.gateway === 'demo' ? await new Promise((done) => setDemo({ amount: order.total, method: wayName(way), done })) : await payWithRazorpay(payment, order, way)
    setDemo(null)
    if (!result) return setFailed("Your payment wasn't completed, so the order hasn't been placed. You can try again or choose cash on delivery.")
    const paid = await api(`/orders/${order.id}/pay/`, { method: 'POST', body: { token: payment.token, ...result } })
    if (!paid.paid_at) return setFailed("We're still waiting for your bank to confirm. Your order will go through by itself if the payment succeeds, so please don't pay again yet.")
    finish(paid)
  }

  async function submit(e) {
    e.preventDefault()
    setFailed('')
    if (RULES.postal_code(f.postal_code) === true) { setBusy(true); await findPin(f.postal_code); setBusy(false) }
    const found = Object.fromEntries(Object.keys(RULES).map((k) => [k, test(k, f[k])]).filter(([, m]) => m))
    if (Object.keys(found).length) return show(found)
    setBusy(true)
    try {
      const { area, ...details } = f
      const body = { ...details, payment_method: method, address: [f.address.trim(), area.trim()].filter(Boolean).join(', '), lines: buyable.map((l) => ({ product: l.id, quantity: l.quantity })) }
      if (method === 'online') return await payOnline(body)
      if (attempt.current) { // switched to cash after starting an online payment
        const last = await api(`/orders/${attempt.current.order.id}/abandon/`, { method: 'POST', body: { token: attempt.current.order.payment.token } })
        attempt.current = null
        if (last.paid_at) return finish(last)
      }
      finish(await api('/orders/', { method: 'POST', body }))
    } catch (err) {
      const byField = Object.fromEntries(Object.entries(err.data || {}).filter(([k]) => k in EMPTY).map(([k, v]) => [k, String(Array.isArray(v) ? v[0] : v)]))
      if (Object.keys(byField).length) show(byField)
      else setFailed(err.data?.lines ? String(Array.isArray(err.data.lines) ? err.data.lines[0] : err.data.lines) : err.message)
    } finally { setBusy(false) }
  }

  const order = (
    <div className="space-y-3">
    {failed && <ErrorBox>{failed}</ErrorBox>}
    <button type="submit" className="btn w-full h-[52px] rounded-lg !py-0 !bg-accent !text-black hover:!bg-black hover:!text-white" disabled={busy || checking || gone.length > 0}>
      {busy ? 'Please wait…' : `${method === 'online' ? 'Pay' : 'Place order ·'} ${money(subtotal + shipping)}${method === 'online' ? ` by ${wayName(way)}` : ''}`}
    </button>
    </div>
  )

  return (
    <div className="page-x pt-6 lg:pt-8 pb-20 lg:pb-28">
      <nav aria-label="Breadcrumb" className="text-sm text-gray-500 mb-2"><Link to="/cart" className="hover:text-black underline underline-offset-4">Cart</Link> <span aria-hidden className="mx-1.5">/</span> <span className="text-black">Checkout</span></nav>
      <h1 className="text-3xl lg:text-4xl font-light tracking-tight mb-5 lg:mb-6">Checkout</h1>

      <form ref={form} onSubmit={submit} noValidate className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-6 lg:gap-8 items-start">
        {/* Phones: a summary that opens on tap, so the form comes first */}
        <details className="lg:hidden bg-white border border-gray-200 rounded-2xl group">
          <summary className="flex items-center justify-between gap-4 px-5 h-14 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 text-sm">Order summary ({count})<svg width="12" height="8" viewBox="0 0 12 8" aria-hidden className="transition-transform group-open:rotate-180"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg></span>
            <span className="font-medium">{money(subtotal + shipping)}</span>
          </summary>
          <div className="px-5 pb-5 pt-4 border-t border-gray-200 space-y-6"><Lines lines={buyable} /><Totals subtotal={subtotal} shipping={shipping} /></div>
        </details>

        <div className="space-y-5 min-w-0">
          {gone.length > 0 && (
            <div role="alert" className="bg-amber-50 border border-amber-300 rounded-2xl p-5 text-sm">
              <p className="font-medium mb-2">{gone.length === 1 ? 'One item in your cart is no longer available' : `${gone.length} items in your cart are no longer available`}</p>
              <ul className="text-gray-700 mb-4 list-disc pl-5 space-y-0.5">{gone.map((l) => <li key={l.id}>{l.name}</li>)}</ul>
              <button type="button" className="font-medium underline underline-offset-4 hover:text-accent-dark" onClick={() => gone.forEach((l) => remove(l.id))}>Remove and continue</button>
            </div>
          )}

          <div className="bg-white border border-gray-200 rounded-2xl">
            <Section title="Contact" aside={user ? `Signed in as ${user.email}` : <>Have an account? <button type="button" className="text-black underline underline-offset-4 hover:text-accent-dark" onClick={() => setLoginOpen(true)}>Sign in</button></>}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Email" type="email" autoComplete="email" {...bind('email')} />
                <Input label="Mobile number" prefix="+91" type="tel" inputMode="numeric" autoComplete="tel-national" {...bind('phone', mobile)} />
              </div>
            </Section>

            <Section title="Delivery address">
              <LocateButton onFill={fillFromLocation} />
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                <Input className="sm:col-span-6" label="Full name" autoComplete="name" {...bind('full_name')} />
                <Input className="sm:col-span-6" label="House no., building, street" autoComplete="address-line1" maxLength={150} {...bind('address')} />
                <Input className="sm:col-span-6" label="Area or landmark (optional)" autoComplete="address-line2" maxLength={100} {...bind('area')} />
                <Input className="sm:col-span-2" label="PIN code" inputMode="numeric" autoComplete="postal-code" {...bind('postal_code', digits(6))} />
                <Input className="sm:col-span-2" label="City or district" autoComplete="address-level2" {...bind('city')} />
                <Select floating className="sm:col-span-2" id="checkout-state" name="state" label="State" value={f.state} error={errors.state} options={STATE_OPTIONS}
                  onChange={(state) => { setF({ ...f, state }); if (errors.state) setErrors({ ...errors, state: test('state', state) }) }} />
              </div>
            </Section>

            <Section title="Payment">
              <div role="radiogroup" aria-label="Payment method" className="space-y-3">
                {online_payment && (
                  <Method id="online" chosen={method} onChoose={setMethod} title="Pay online" note="UPI, cards, net banking and wallets">
                    <Ways value={way} onChange={setWay} />
                  </Method>
                )}
                <Method id="cod" chosen={method} onChoose={setMethod} title="Cash on delivery" note="Pay when your order arrives"
                  icon={<svg width="26" height="18" viewBox="0 0 26 18" aria-hidden className="text-gray-600"><g fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="1" y="1" width="24" height="16" rx="2.5" /><circle cx="13" cy="9" r="3.5" /><path d="M5 9h.01M21 9h.01" strokeLinecap="round" strokeWidth="2" /></g></svg>} />
              </div>
              {method === 'online' && <p className="mt-3 text-[13px] text-gray-600">{online_payment === 'demo' ? 'Test mode: no money will be taken.' : 'Next, a secure Razorpay window opens to finish paying. We never see or store your card or UPI details.'}</p>}
            </Section>
          </div>

          <div className="lg:hidden">{order}</div>
        </div>
        {demo && <DemoPayment amount={demo.amount} method={demo.method} onDone={demo.done} />}

        <aside className="hidden lg:block sticky top-24 bg-white border border-gray-200 rounded-2xl p-7">
          <div className="flex items-center justify-between mb-6"><h2 className="text-lg font-medium tracking-tight">Order summary</h2><Link to="/cart" className="text-sm underline underline-offset-4 hover:text-accent-dark">Edit cart</Link></div>
          <div className="max-h-[38vh] overflow-y-auto pt-2 pr-2 -mr-2 mb-6"><Lines lines={buyable} /></div>
          <div className="border-t border-gray-200 pt-5 mb-6"><Totals subtotal={subtotal} shipping={shipping} /></div>
          {order}
          <p className="mt-4 text-xs text-gray-500 text-center">By placing this order you agree to our <Link to="/terms" target="_blank" className="underline underline-offset-2 hover:text-black">terms</Link>. <Link to="/shipping" target="_blank" className="underline underline-offset-2 hover:text-black">Shipping and returns</Link></p>
          <p className="mt-2 text-[11px] text-gray-400 text-center">PIN code data: India Post (data.gov.in), <a href="https://www.geonames.org" target="_blank" rel="noreferrer" className="hover:text-gray-600">GeoNames</a></p>
        </aside>
      </form>
    </div>
  )
}
