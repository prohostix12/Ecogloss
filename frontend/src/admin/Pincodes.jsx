import { useEffect, useState } from 'react'
import SearchField from '../components/SearchField.jsx'
import Select from '../components/Select.jsx'
import { api } from '../lib/api.js'
import { STATES } from '../lib/states.js'
import { Badge, Card, Confirm, Label, Modal, Page, Pager, Spinner, Table, btn, btnDanger, btnGhost, inp, useDebounced, useToast } from './ui.jsx'

const SIZE = 50
const post = (action, body) => api(`/admin/pincodes/${action}/`, { method: 'POST', body })
const n = (x) => x.toLocaleString('en-IN')
const codes = (x) => `${n(x)} PIN code${x === 1 ? '' : 's'}`

function AddForm({ onClose, onAdded }) {
  const [f, setF] = useState({ pin: '', city: '', state: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    if (!f.state) return setErr('Choose a state.')
    setBusy(true); setErr('')
    try { await post('add', { ...f, pin: f.pin.trim() }); onAdded(f.pin.trim()) } catch (e2) { setErr(Object.values(e2.data || {})[0]?.[0] || e2.message); setBusy(false) }
  }
  return (
    <Modal title="Add a missing PIN code" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-gray-600">For a real PIN code that's too new to be in the list. Check it with India Post first.</p>
        <Label label="PIN code"><input className={inp} required inputMode="numeric" maxLength={6} value={f.pin} onChange={set('pin')} /></Label>
        <Label label="City or district"><input className={inp} required maxLength={100} value={f.city} onChange={set('city')} /></Label>
        <Select caption="State" label="State" value={f.state} onChange={(state) => setF({ ...f, state })} options={[['', 'Choose a state'], ...STATES.map((s) => [s, s])]} />
        {err && <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{err}</p>}
        <div className="flex justify-end gap-3 pt-2"><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button className={btn} disabled={busy}>{busy ? 'Adding…' : 'Add PIN code'}</button></div>
      </form>
    </Modal>
  )
}

// Which PIN codes the store delivers to: one at a time, a ticked few, or everything a search finds
export default function Pincodes() {
  const toast = useToast()
  const [q, setQ] = useState(''); const search = useDebounced(q.trim())
  const [state, setState] = useState(''); const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [tick, setTick] = useState(0)
  const [ticked, setTicked] = useState(() => new Set())
  const [asking, setAsking] = useState(null) // { refused, pins? }
  const [adding, setAdding] = useState(false)
  const filter = { q: search, state, status }
  const filtered = !!(search || state || status)

  useEffect(() => { setPage(1); setTicked(new Set()) }, [search, state, status])
  useEffect(() => {
    let alive = true
    post('search', { q: search, state, status, page }).then((d) => alive && setData(d)).catch((e) => alive && toast(e.message, 'err'))
    return () => { alive = false }
  }, [search, state, status, page, tick]) // eslint-disable-line

  const reload = () => { setTicked(new Set()); setTick((t) => t + 1) }
  const apply = async ({ refused, pins }) => {
    try {
      const { changed } = await post('set', pins ? { pins, refused } : { ...filter, expect: data.count, refused })
      toast(changed ? `${codes(changed)} ${refused ? 'blocked' : 'unblocked'}` : 'Nothing needed changing')
    } catch (e) { toast(e.message, 'err') }
    setAsking(null); reload()
  }
  const removeAdded = async (pin) => { try { await post('remove', { pin }); toast(`${pin} removed`) } catch (e) { toast(e.message, 'err') } reload() }

  if (!data) return <Spinner />
  const rows = data.results
  const all = rows.length > 0 && rows.every((r) => ticked.has(r.pin))
  const flip = (pin) => setTicked((t) => { const s = new Set(t); s.has(pin) ? s.delete(pin) : s.add(pin); return s })
  const many = ticked.size > 0
  const count = many ? ticked.size : data.count
  const act = (refused) => setAsking({ refused, ...(many ? { pins: [...ticked] } : {}) })

  return (
    <Page title="Delivery areas" action={<button className={btnGhost} onClick={() => setAdding(true)}>+ Add a missing PIN code</button>}>
      <div className="grid grid-cols-2 gap-4 mb-5 max-w-xl">
        <Card className="p-5"><p className="text-2xl font-light">{n(data.total - data.refused)}</p><p className="text-xs text-gray-500 mt-1">PIN codes you deliver to</p></Card>
        <Card className="p-5"><p className={`text-2xl font-light ${data.refused ? 'text-red-600' : ''}`}>{n(data.refused)}</p><p className="text-xs text-gray-500 mt-1">PIN codes blocked</p></Card>
      </div>

      <div className="flex flex-wrap gap-3 mb-2">
        <SearchField className="w-full sm:w-80" label="Search PIN codes" placeholder="PIN code, range or district" value={q} onChange={setQ} />
        <Select className="flex-1 sm:flex-none sm:w-60" label="State" value={state} onChange={setState} options={[['', 'All states'], ...STATES.map((s) => [s, s])]} />
        <Select className="flex-1 sm:flex-none sm:w-44" label="Delivery" value={status} onChange={setStatus} options={[['', 'Any status'], ['open', 'Delivering'], ['refused', 'Blocked'], ['added', 'Added by you']]} />
      </div>
      <p className="text-xs text-gray-500 mb-4">Try <b className="font-medium">560001</b>, <b className="font-medium">5600</b> (all starting with it), <b className="font-medium">560001-560050</b>, a pasted list of PIN codes, or a district such as <b className="font-medium">Ernakulam</b>.</p>
      {data.missing_count > 0 && <p className="mb-4 text-sm bg-amber-50 border border-amber-200 px-4 py-3">Not real PIN codes, so left out: {data.missing.join(', ')}{data.missing_count > data.missing.length && ` and ${n(data.missing_count - data.missing.length)} more`}.</p>}

      <div className="flex flex-wrap items-center gap-3 mb-3 min-h-[42px]">
        <p className="text-sm mr-auto" aria-live="polite">{many ? `${codes(ticked.size)} ticked` : filtered ? `${codes(data.count)} found` : codes(data.count)}</p>
        {(many || (filtered && data.count > 0)) && (
          <>
            <button className={btnGhost} onClick={() => act(false)}>Unblock {many ? 'ticked' : `all ${n(count)}`}</button>
            <button className={btnDanger} onClick={() => act(true)}>Block {many ? 'ticked' : `all ${n(count)}`}</button>
          </>
        )}
      </div>

      <Table head={[<input key="all" type="checkbox" className="accent-black w-4 h-4 align-middle" aria-label="Tick all on this page" checked={all} onChange={() => setTicked((t) => { const s = new Set(t); rows.forEach((r) => (all ? s.delete(r.pin) : s.add(r.pin))); return s })} />, 'PIN code', 'District', 'State', 'Delivery', '']} empty={!rows.length && 'No PIN codes found.'}>
        {rows.map((r) => (
          <tr key={r.pin} className="hover:bg-gray-50">
            <td className="px-4 py-2.5 w-10"><input type="checkbox" className="accent-black w-4 h-4 align-middle" aria-label={`Tick ${r.pin}`} checked={ticked.has(r.pin)} onChange={() => flip(r.pin)} /></td>
            <td className="px-4 py-2.5 font-medium">{r.pin}{r.added && <span className="ml-2 font-normal text-xs text-gray-500">added by you</span>}</td>
            <td className="px-4 py-2.5 text-gray-600">{r.city || '—'}</td>
            <td className="px-4 py-2.5 text-gray-600">{r.state || '—'}</td>
            <td className="px-4 py-2.5"><Badge tone={r.refused ? 'warn' : 'on'}>{r.refused ? 'Blocked' : 'Delivering'}</Badge></td>
            <td className="px-4 py-2.5 text-right whitespace-nowrap">
              {r.added && <button className="text-sm text-red-600 underline underline-offset-4 mr-4" onClick={() => removeAdded(r.pin)}>Remove</button>}
              <button className={`h-8 w-20 rounded-md border bg-white text-sm transition-colors ${r.refused ? 'border-gray-300 hover:border-black' : 'border-red-300 text-red-600 hover:bg-red-600 hover:text-white'}`} aria-label={`${r.refused ? 'Unblock' : 'Block'} ${r.pin}`} onClick={() => apply({ refused: !r.refused, pins: [r.pin] })}>{r.refused ? 'Unblock' : 'Block'}</button>
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={page} count={data.count} size={SIZE} onPage={setPage} />
      <p className="text-xs text-gray-500 mt-4">Blocked PIN codes can't be ordered to from now on. Orders already placed aren't affected.</p>

      {asking && (
        <Confirm title={asking.refused ? 'Block delivery?' : 'Unblock delivery?'} confirmLabel={asking.refused ? `Block ${codes(count)}` : `Unblock ${codes(count)}`} onClose={() => setAsking(null)} onConfirm={() => apply(asking)}
          text={asking.refused ? `Customers won't be able to order to ${count === 1 ? 'this PIN code' : `these ${codes(count)}`}${!many && state ? ` in ${state}` : ''} until you unblock ${count === 1 ? 'it' : 'them'}.${count >= data.total - data.refused && count > 1000 ? ' This is everywhere you deliver, so nobody could order.' : ''}` : `Customers will be able to order to ${count === 1 ? 'this PIN code' : `these ${codes(count)}`} again.`} />
      )}
      {adding && <AddForm onClose={() => setAdding(false)} onAdded={(pin) => { setAdding(false); toast(`${pin} added`); setQ(pin); reload() }} />}
    </Page>
  )
}
