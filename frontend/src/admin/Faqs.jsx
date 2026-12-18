import { useState } from 'react'
import { api } from '../lib/api.js'
import { Badge, Card, Confirm, Label, Modal, Page, Spinner, btn, btnGhost, inp, useAdminList, useToast } from './ui.jsx'

const SHORT = 5 // how many the home and support pages show (components/FAQ.jsx)
const Q_MAX = 200
const A_MAX = 3000

function FaqForm({ faq, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ question: faq?.question || '', answer: faq?.answer || '', is_active: faq ? faq.is_active : true })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErrors({})
    try {
      await api(faq ? `/admin/faqs/${faq.id}/` : '/admin/faqs/', { method: faq ? 'PATCH' : 'POST', body: f })
      toast(faq ? 'Question saved' : 'Question added')
      onSaved()
    } catch (err) {
      setErrors(err.data || {}); toast(err.message, 'err')
    } finally { setBusy(false) }
  }

  const note = (k) => errors[k] && <span className="block text-xs text-red-600 mt-1">{[].concat(errors[k]).join(' ')}</span>
  return (
    <Modal title={faq ? 'Edit question' : 'New question'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-5">
        <Label label="Question" hint={`${f.question.length} / ${Q_MAX}`}>
          <input className={inp} value={f.question} onChange={set('question')} maxLength={Q_MAX} required autoFocus placeholder="e.g. Is EcoGloss safe on ceramic coatings?" />
          {note('question')}
        </Label>
        <Label label="Answer" hint={`Press Enter for a new line. ${f.answer.length} / ${A_MAX}`}>
          <textarea className={inp} rows={7} value={f.answer} onChange={set('answer')} maxLength={A_MAX} required />
          {note('answer')}
        </Label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="w-4 h-4 accent-[#6f9f35]" checked={f.is_active} onChange={set('is_active')} />
          Show this question in the store
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btn} disabled={busy}>{busy ? 'Saving…' : faq ? 'Save changes' : 'Add question'}</button>
        </div>
      </form>
    </Modal>
  )
}

const Arrow = ({ up, ...p }) => (
  <button type="button" {...p} className="w-8 h-8 rounded-md border border-gray-300 bg-white flex items-center justify-center text-gray-600 hover:border-black hover:text-black disabled:opacity-30 disabled:pointer-events-none">
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={up ? '' : 'rotate-180'}><path d="M2 8l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </button>
)

export default function Faqs() {
  const toast = useToast()
  const { rows, loading, error, reload } = useAdminList('/admin/faqs/')
  const [editing, setEditing] = useState(null) // null | 'new' | faq
  const [deleting, setDeleting] = useState(null)
  const [moving, setMoving] = useState(false)

  const toggle = async (faq) => {
    try { await api(`/admin/faqs/${faq.id}/`, { method: 'PATCH', body: { is_active: !faq.is_active } }); toast(faq.is_active ? 'Hidden from the store' : 'Shown in the store'); reload() }
    catch (e) { toast(e.message, 'err') }
  }
  const move = async (i, to) => {
    const ids = rows.map((r) => r.id)
    ids.splice(to, 0, ids.splice(i, 1)[0])
    setMoving(true)
    try { await api('/admin/faqs/order/', { method: 'POST', body: { ids } }); reload() }
    catch (e) { toast(e.message, 'err'); reload() } finally { setMoving(false) }
  }

  // Which questions the short lists on the home and support pages show
  const shown = rows.filter((r) => r.is_active).slice(0, SHORT).map((r) => r.id)

  return (
    <Page title="FAQs" action={<button className={btn} onClick={() => setEditing('new')}>+ New question</button>}>
      <p className="mb-4 text-sm text-gray-600 max-w-3xl">Questions show in the store in this order. The first {SHORT} visible ones appear on the home and support pages; the FAQ page shows them all. Use the arrows to move a question.</p>
      {error ? <p className="text-sm bg-red-50 border border-red-200 text-red-700 px-4 py-3">Could not load the questions. {error.message}</p> : loading && !rows.length ? <Spinner /> : (
        <Card className="divide-y divide-gray-100">
          {rows.length === 0 && <p className="p-10 text-center text-gray-500">No questions yet. Add the first one, and it will show in the store.</p>}
          {rows.map((r, i) => (
            <div key={r.id} className={`flex items-start gap-4 px-4 sm:px-5 py-4 ${r.is_active ? '' : 'bg-gray-50/70'}`}>
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <Arrow up aria-label={`Move "${r.question}" up`} disabled={i === 0 || moving} onClick={() => move(i, i - 1)} />
                <span className="text-xs text-gray-500 tabular-nums">{i + 1}</span>
                <Arrow aria-label={`Move "${r.question}" down`} disabled={i === rows.length - 1 || moving} onClick={() => move(i, i + 1)} />
              </div>
              <div className="flex-1 min-w-0">
                <button type="button" className={`text-left text-[15px] hover:underline underline-offset-4 ${r.is_active ? '' : 'text-gray-500'}`} onClick={() => setEditing(r)}>{r.question}</button>
                <p className="mt-1 text-sm text-gray-600 line-clamp-2 whitespace-pre-line">{r.answer}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => toggle(r)} title={r.is_active ? 'Hide from the store' : 'Show in the store'}><Badge tone={r.is_active ? 'on' : 'off'}>{r.is_active ? 'Visible' : 'Hidden'}</Badge></button>
                  {shown.includes(r.id) && <Badge tone="new">On home page</Badge>}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-x-4 gap-y-2 text-sm whitespace-nowrap pt-0.5">
                <button type="button" className="underline underline-offset-4" onClick={() => setEditing(r)}>Edit</button>
                <button type="button" className="text-red-600 underline underline-offset-4" onClick={() => setDeleting(r)}>Delete</button>
              </div>
            </div>
          ))}
        </Card>
      )}
      {editing && <FaqForm faq={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      {deleting && (
        <Confirm title="Delete question" text={`Delete "${deleting.question}" permanently? To take it off the store for now, hide it instead.`}
          onConfirm={async () => { try { await api(`/admin/faqs/${deleting.id}/`, { method: 'DELETE' }); toast('Question deleted'); setDeleting(null); reload() } catch (e) { toast(e.message, 'err'); setDeleting(null) } }}
          onClose={() => setDeleting(null)} />
      )}
    </Page>
  )
}
