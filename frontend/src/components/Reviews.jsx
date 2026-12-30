import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useContent } from '../context/ContentContext.jsx'
import { api } from '../lib/api.js'
import Stars, { StarInput } from './Stars.jsx'
import { ErrorBox } from './ui.jsx'

// Customer reviews on a product page: the rating summary, everyone's reviews, and a form to write or change your own.
// Only customers who have bought the product can write one (the server checks; `can_review` says so ahead of time).
// `onSummary` hears the latest average and count, so the rating under the product name stays in step.

const date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const BODY_MAX = 2000

function Form({ slug, mine, onDone, onCancel }) {
  const [rating, setRating] = useState(mine?.rating || 0)
  const [title, setTitle] = useState(mine?.title || '')
  const [body, setBody] = useState(mine?.body || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!rating) return setError('Choose a star rating.')
    setBusy(true); setError('')
    try {
      await api(`/products/${slug}/reviews/`, { method: 'POST', body: { rating, title, body } })
      onDone(mine ? 'Your review has been updated.' : 'Thanks! Your review is now on this page.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  async function remove() {
    if (!window.confirm('Delete your review?')) return
    setBusy(true)
    try { await api(`/products/${slug}/reviews/`, { method: 'DELETE' }); onDone('Your review has been deleted.') } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="bg-canvas border border-gray-200 p-5 sm:p-6 mb-8 space-y-5 animate-fade-up">
      <p className="text-lg font-light">{mine ? 'Edit your review' : 'Write a review'}</p>
      <div><p className="text-xs text-gray-600 mb-2">Your rating</p><StarInput value={rating} onChange={(n) => { setRating(n); setError('') }} /></div>
      <label className="block">
        <span className="block text-xs text-gray-600 mb-2">Title <span className="text-gray-400">(optional)</span></span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Sum it up in a few words" />
      </label>
      <label className="block">
        <span className="flex justify-between text-xs text-gray-600 mb-2"><span>Your review <span className="text-gray-400">(optional)</span></span><span className="text-gray-400">{body.length}/{BODY_MAX}</span></span>
        <textarea className="input leading-relaxed" rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} placeholder="How did it work on your car? What did you like or not like?" />
      </label>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : mine ? 'Update review' : 'Post review'}</button>
        <button type="button" className="text-sm underline underline-offset-4 hover:text-accent-dark" onClick={onCancel}>Cancel</button>
        {mine && <button type="button" className="ml-auto text-sm text-red-600 hover:underline underline-offset-4" onClick={remove} disabled={busy}>Delete my review</button>}
      </div>
    </form>
  )
}

function Review({ r }) {
  return (
    <li className="py-6 border-b border-gray-200 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={r.rating} size={15} />
        {r.title && <p className="font-medium text-[15px]">{r.title}</p>}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-gray-500">
        <span className="text-gray-800">{r.author}</span>
        {r.verified && (
          <span className="inline-flex items-center gap-1 text-accent-dark">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            Verified buyer
          </span>
        )}
        <span aria-hidden>·</span>
        <span>{date(r.created_at)}{r.edited && ' (edited)'}</span>
      </p>
      {r.body && <p className="mt-3 text-sm lg:text-[15px] text-gray-700 leading-relaxed whitespace-pre-line">{r.body}</p>}
    </li>
  )
}

export default function Reviews({ slug, onSummary }) {
  const { user, setLoginOpen } = useAuth()
  const c = useContent('shop')
  const [data, setData] = useState(null) // { summary, mine, canReview }
  const [list, setList] = useState([])
  const [next, setNext] = useState(null)
  const [writing, setWriting] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [more, setMore] = useState(false)

  const load = useCallback(async (page = 1) => {
    const d = await api(`/products/${slug}/reviews/?page=${page}`)
    setData({ summary: d.results.summary, mine: d.results.mine, canReview: d.results.can_review })
    setList((l) => (page === 1 ? d.results.reviews : [...l, ...d.results.reviews]))
    setNext(d.next ? page + 1 : null)
    onSummary?.(d.results.summary)
  }, [slug, onSummary])

  // Again when someone signs in or out, so "your review" follows them
  useEffect(() => { setWriting(false); setNote(''); load().catch((e) => setError(e.message)) }, [load, user])

  // Arriving from a product card's stars (/products/x#reviews): the reviews load after the page, so go to them then
  const loaded = !!data
  useEffect(() => { if (loaded && window.location.hash === '#reviews') document.getElementById('reviews')?.scrollIntoView() }, [loaded])

  const done = async (message) => { setWriting(false); setNote(message); await load().catch(() => {}) }
  const write = () => (user ? (setWriting(true), setNote('')) : setLoginOpen(true))

  if (error || !data) return null // nothing until there's something to show; a failed load just leaves reviews out
  const { summary, mine, canReview } = data
  // No reviews yet: the section only appears for a customer who bought the product, so they can write the first one
  if (summary.count === 0 && !canReview) return null
  const most = Math.max(1, ...Object.values(summary.counts))

  return (
    <section id="reviews" className="bg-white border-t border-gray-200 scroll-mt-20">
      <div className="page-x py-14 lg:py-20 grid lg:grid-cols-[300px_1fr] gap-10 lg:gap-16 items-start">
        {/* Summary */}
        <div className="lg:sticky lg:top-24">
          <h2 className="text-2xl lg:text-3xl font-light tracking-tight">{c.reviews_title}</h2>
          {summary.count > 0 ? (
            <>
              <div className="mt-5 flex items-end gap-3">
                <span className="text-5xl font-light leading-none tabular-nums">{summary.average.toFixed(1)}</span>
                <div className="pb-1"><Stars value={summary.average} size={18} /><p className="mt-1 text-[13px] text-gray-500">{summary.count} {summary.count === 1 ? 'review' : 'reviews'}</p></div>
              </div>
              <ul className="mt-6 space-y-2" aria-label="Ratings breakdown">
                {[5, 4, 3, 2, 1].map((n) => {
                  const k = summary.counts[n] || 0
                  return (
                    <li key={n} className="flex items-center gap-3 text-[13px]">
                      <span className="w-12 text-gray-600 whitespace-nowrap">{n} star</span>
                      <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${(k / most) * 100}%` }} /></span>
                      <span className="w-6 text-right text-gray-500 tabular-nums">{k}</span>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}
          {!writing && (!user || canReview) && (
            <button type="button" onClick={write} className="btn-outline mt-7 w-full">{mine ? 'Edit your review' : 'Write a review'}</button>
          )}
          {!user && <p className="mt-2 text-xs text-gray-500 text-center">Bought this product? Sign in to review it.</p>}
          {user && !canReview && (
            <p className="mt-7 flex gap-2.5 text-[13px] text-gray-600 bg-canvas border border-gray-200 px-4 py-3">
              <svg className="flex-shrink-0 mt-0.5" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5h.01" /></svg>
              Only customers who have bought this product can review it.
            </p>
          )}
        </div>

        {/* Reviews */}
        <div className="min-w-0">
          {note && <p role="status" className="mb-6 bg-green-50 border border-green-200 text-green-800 text-sm px-4 py-3">{note}</p>}
          {writing && <Form slug={slug} mine={mine} onDone={done} onCancel={() => setWriting(false)} />}
          {list.length > 0 ? (
            <ul className="border-t border-gray-200">{list.map((r) => <Review key={r.id} r={r} />)}</ul>
          ) : !writing && (
            <div className="border border-dashed border-gray-300 px-6 py-12 text-center">
              <Stars value={0} size={22} />
              <p className="mt-3 text-gray-600">You bought this product. Be the first to review it.</p>
            </div>
          )}
          {next && (
            <button type="button" disabled={more} className="btn-outline mt-6" onClick={async () => { setMore(true); await load(next).catch(() => {}); setMore(false) }}>
              {more ? 'Loading…' : 'Show more reviews'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
