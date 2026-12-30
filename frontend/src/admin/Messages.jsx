import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Badge, Card, Confirm, Modal, Page, Pager, Spinner, btn, btnDanger, btnGhost, fmtDateTime, useAdminList, useToast } from './ui.jsx'
import Segments from '../components/Segments.jsx'

export default function Messages() {
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [del, setDel] = useState(null)
  const { rows, count, loading, reload } = useAdminList('/admin/messages/', { is_read: filter, page })
  useEffect(() => { setPage(1) }, [filter])

  const read = async (m, val = true) => { try { await api(`/admin/messages/${m.id}/`, { method: 'PATCH', body: { is_read: val } }); reload() } catch (e) { toast(e.message, 'err') } }
  const view = (m) => { setOpen(m); if (!m.is_read) read(m) }

  return (
    <Page title="Messages">
      <div className="flex gap-2 mb-4">
        <Segments label="Show messages" value={filter} onChange={setFilter} options={[['', 'All'], ['false', 'Unread'], ['true', 'Read']]} />
      </div>
      {loading && !rows.length ? <Spinner /> : (
        <>
          <Card className="divide-y divide-gray-100">
            {rows.length === 0 && <p className="p-10 text-center text-gray-500">No messages.</p>}
            {rows.map((m) => (
              <button key={m.id} onClick={() => view(m)} className="w-full text-left flex items-start gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
                <span className={`mt-2 w-2 h-2 rounded-full flex-shrink-0 ${m.is_read ? 'bg-transparent' : 'bg-accent'}`} aria-label={m.is_read ? 'Read' : 'Unread'} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3"><p className={`text-sm ${m.is_read ? '' : 'font-medium'}`}>{m.name}</p><p className="text-xs text-gray-500">{m.email}</p>{m.topic && <Badge tone="off">{m.topic}</Badge>}</div>
                  <p className="text-sm text-gray-600 truncate mt-1">{m.message}</p>
                </div>
                <span className="text-xs text-gray-400 whitespace-nowrap">{fmtDateTime(m.created_at)}</span>
              </button>
            ))}
          </Card>
          <Pager page={page} count={count} onPage={setPage} />
        </>
      )}
      {open && (
        <Modal title={open.topic || 'Message'} onClose={() => setOpen(null)}>
          <p className="text-sm mb-1">{open.name} · <a className="underline underline-offset-4" href={`mailto:${open.email}`}>{open.email}</a></p>
          <p className="text-xs text-gray-500 mb-5">{fmtDateTime(open.created_at)}</p>
          <p className="text-sm leading-relaxed whitespace-pre-wrap bg-white border border-gray-200 p-4 mb-6">{open.message}</p>
          <div className="flex flex-wrap justify-between gap-3">
            <button className={btnDanger} onClick={() => setDel(open)}>Delete</button>
            <div className="flex gap-3">
              <button className={btnGhost} onClick={() => { read(open, false); setOpen(null) }}>Mark unread</button>
              <a className={btn} href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.topic || 'your message'}`)}`}>Reply by email</a>
            </div>
          </div>
        </Modal>
      )}
      {del && <Confirm title="Delete message" text="This permanently deletes the message." onClose={() => setDel(null)} onConfirm={async () => { try { await api(`/admin/messages/${del.id}/`, { method: 'DELETE' }); toast('Message deleted'); setDel(null); setOpen(null); reload() } catch (e) { toast(e.message, 'err') } }} />}
    </Page>
  )
}
