import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SECTION, SECTIONS, TOKENS, defaults, fillItem, resolve } from '../content/schema.js'
import { useContentStore } from '../context/ContentContext.jsx'
import { api } from '../lib/api.js'
import { Card, Confirm, Page, btn, btnGhost, inp, useToast } from './ui.jsx'

// Admin → Website content: every word and picture on the site, section by section (see content/schema.js).
// Only what differs from the site's built-in content is saved, so "Restore original" is always one click away.

const VIEW = { brand: '/', menu: '/', hero: '/', home: '/', faq: '/faq', about: '/about', contact: '/contact', shipping: '/shipping', pages: '/our-story', footer: '/', signin: '/account', shop: '/products' }
const SAFE_LINK = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i
const isLink = (name) => name === 'to' || name === 'link' || name.endsWith('_link')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const small = 'text-xs text-gray-500 hover:text-black underline underline-offset-2'

/** What's wrong with a section before it's saved, in words for the admin, or ''. */
function problem(key, data) {
  let bad = ''
  const walk = (v) => {
    if (bad) return
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (isLink(k) && typeof x === 'string' && x.trim() && !SAFE_LINK.test(x.trim())) { bad = `"${x}" isn't a link the site can use. Start it with / for a page of this site, or https:// for another website.`; return }
        walk(x)
      }
    }
  }
  walk(data)
  if (bad) return bad
  if (key === 'pages') {
    const seen = new Set()
    for (const p of data.pages) {
      const path = p.path.trim().toLowerCase()
      if (!path.startsWith('/') || path === '/') return `Every page needs an address that starts with /, like /careers. "${p.title || 'A page'}" doesn't have one.`
      if (seen.has(path)) return `Two pages use the address ${p.path}. Give each page its own address.`
      seen.add(path)
    }
  }
  return ''
}

export default function Content() {
  const [params, setParams] = useSearchParams()
  const key = SECTION[params.get('s')] ? params.get('s') : SECTIONS[0].key
  const section = SECTION[key]
  const { saved, reload } = useContentStore()
  const toast = useToast()
  const base = useMemo(() => defaults(key), [key])
  const original = useMemo(() => resolve(key, saved[key]), [key, saved])
  const [draft, setDraft] = useState(original)
  const [busy, setBusy] = useState(false)
  const [resetting, setResetting] = useState(false)
  useEffect(() => { setDraft(original) }, [original])
  const dirty = !same(draft, original)
  const edited = !!saved[key] && Object.keys(saved[key]).length > 0

  // Don't lose unsaved changes by closing the tab or switching section
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const open = (k) => {
    if (k === key || (dirty && !window.confirm('You have unsaved changes in this section. Leave without saving?'))) return
    setParams({ s: k })
    window.scrollTo(0, 0)
  }

  async function save() {
    const why = problem(key, draft)
    if (why) return toast(why, 'err')
    // Only the fields that differ from the built-in content, so the rest keeps up with any later improvements
    const changes = Object.fromEntries(Object.entries(draft).filter(([k, v]) => !same(v, base[k])))
    setBusy(true)
    try {
      if (Object.keys(changes).length) await api(`/admin/content/${key}/`, { method: 'PUT', body: { data: changes } })
      else await api(`/admin/content/${key}/`, { method: 'DELETE' })
      await reload()
      toast('Saved — live on the store now')
    } catch (err) { toast(err.message, 'err') } finally { setBusy(false) }
  }

  async function restoreAll() {
    try {
      await api(`/admin/content/${key}/`, { method: 'DELETE' })
      await reload()
      setDraft(defaults(key))
      toast('Section restored to the original content')
    } catch (err) { toast(err.message, 'err') }
    setResetting(false)
  }

  return (
    <Page title="Website content" action={<a href={VIEW[key]} target="_blank" rel="noreferrer" className={btnGhost}>View on the site ↗</a>}>
      <div className="grid lg:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Sections */}
        <nav aria-label="Sections" className="lg:sticky lg:top-6">
          <select className={`${inp} lg:hidden`} value={key} onChange={(e) => open(e.target.value)} aria-label="Section">
            {SECTIONS.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}
          </select>
          <ul className="hidden lg:block space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => open(s.key)} aria-current={s.key === key ? 'page' : undefined}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between gap-2 ${s.key === key ? 'bg-white border border-gray-200 font-medium' : 'text-gray-600 hover:text-black hover:bg-white/60 border border-transparent'}`}>
                  {s.title}
                  {saved[s.key] && Object.keys(saved[s.key]).length > 0 && <span title="Edited" className="w-1.5 h-1.5 rounded-full bg-accent-dark flex-shrink-0" />}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* Editor */}
        <div className="min-w-0">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
              <div>
                <h2 className="text-lg">{section.title}</h2>
                {section.hint && <p className="text-xs text-gray-500 mt-1 max-w-xl">{section.hint}</p>}
              </div>
              {edited && <button type="button" className={small} onClick={() => setResetting(true)}>Restore the whole section</button>}
            </div>
            <div className="space-y-6">
              {section.fields.map((f) => (
                <Field key={`${key}.${f.name}`} f={f} value={draft[f.name]} original={base[f.name]} onChange={(v) => setDraft((d) => ({ ...d, [f.name]: v }))} />
              ))}
            </div>
          </Card>

          {/* Save bar: stays in view while there are changes */}
          <div className={`mt-4 -mx-4 sm:mx-0 px-4 sm:px-5 py-3 sm:rounded-lg flex flex-wrap items-center justify-between gap-3 ${dirty ? 'sticky bottom-0 z-10 bg-ink text-white shadow-2xl' : ''}`}>
            <p className="text-sm">{dirty ? 'You have unsaved changes.' : <span className="text-gray-500">All changes saved.</span>}</p>
            <div className="flex gap-3">
              {dirty && <button type="button" className="text-sm text-white/70 hover:text-white px-3" onClick={() => setDraft(original)}>Discard</button>}
              <button type="button" className={`${btn} ${dirty ? '!bg-accent !text-black hover:!bg-white' : ''}`} disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </div>
      </div>
      {resetting && (
        <Confirm title="Restore the original content?" confirmLabel="Restore" onClose={() => setResetting(false)} onConfirm={restoreAll}
          text={`Everything you changed in "${section.title}" goes back to how the site was built, including uploaded pictures. This can't be undone.`} />
      )}
    </Page>
  )
}

/* ---------- one field ---------- */

function Help({ f }) {
  return (
    <>
      {f.hint && <span className="block text-[11px] text-gray-500 mt-1">{f.hint}</span>}
      {f.type === 'rich' && !f.inline && (
        <span className="block text-[11px] text-gray-500 mt-1">
          Empty line: new paragraph · <code>- </code>bullet · <code>1. </code>numbered step · <code>### </code>heading · <code>**bold**</code> · <code>[text](/page)</code> link
        </span>
      )}
      {f.type === 'rich' && f.inline && <span className="block text-[11px] text-gray-500 mt-1"><code>**bold**</code> · <code>[text](/page)</code> link</span>}
      {(f.tokens || f.type === 'rich') && (
        <span className="block text-[11px] text-gray-500 mt-1">Placeholders: {TOKENS.map(([t, what], i) => <span key={t} title={what}>{i ? ', ' : ''}<code>{t}</code></span>)}</span>
      )}
    </>
  )
}

function Field({ f, value, onChange, original }) {
  const changed = original !== undefined && !same(value, original)
  const restore = changed && <button type="button" className={small} onClick={() => onChange(original)}>Restore original</button>

  if (f.type === 'list') return <ListField f={f} value={value || []} onChange={onChange} restore={restore} />
  if (f.type === 'image' || f.type === 'video') return <MediaField f={f} value={value} onChange={onChange} restore={restore} />
  if (f.type === 'toggle') {
    return (
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#6f9f35]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        <span className="text-sm">{f.label}<Help f={f} /></span>
      </label>
    )
  }

  let input
  if (f.type === 'select') {
    input = <select className={inp} value={value} onChange={(e) => onChange(e.target.value)}>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  } else if (f.type === 'number') {
    input = <input className={`${inp} max-w-[10rem]`} type="number" min={f.min} max={f.max} step="0.5" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  } else if (f.type === 'textarea' || (f.type === 'rich' && !f.inline)) {
    input = <textarea className={`${inp} leading-relaxed ${f.type === 'rich' ? 'font-mono text-[13px]' : ''}`} rows={f.rows || 3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  } else {
    input = <input className={inp} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={isLink(f.name) ? '/page or https://…' : undefined} />
  }
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 mb-1.5"><span className="text-xs text-gray-600">{f.label}</span>{restore}</span>
      {input}
      <Help f={f} />
    </label>
  )
}

/* ---------- pictures and videos ---------- */

function MediaField({ f, value, onChange, restore }) {
  const toast = useToast()
  const file = useRef(null)
  const [busy, setBusy] = useState(false)
  const video = f.type === 'video'

  async function upload(e) {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    const body = new FormData()
    body.append('file', picked)
    setBusy(true)
    try {
      const r = await api('/admin/uploads/', { method: 'POST', body })
      if (r.kind !== f.type) toast(`That's ${r.kind === 'video' ? 'a video' : 'a picture'}. This needs ${video ? 'a video' : 'a picture'}.`, 'err')
      else { onChange(r.url); toast('Uploaded. Save changes to put it on the site.') }
    } catch (err) { toast(err.message, 'err') } finally { setBusy(false) }
  }

  return (
    <div>
      <span className="flex items-baseline justify-between gap-3 mb-1.5"><span className="text-xs text-gray-600">{f.label}</span>{restore}</span>
      <div className="flex flex-col sm:flex-row gap-4">
        <div className={`relative w-full sm:w-56 aspect-video flex-shrink-0 rounded-lg border border-gray-200 overflow-hidden flex items-center justify-center ${f.dark ? 'bg-ink' : 'bg-[repeating-conic-gradient(#f3f3f3_0_25%,#fff_0_50%)] [background-size:16px_16px]'}`}>
          {!value ? <span className="text-xs text-gray-400">None</span>
            : video ? <video key={value} src={value} className="w-full h-full object-cover" muted loop autoPlay playsInline />
              : <img src={value} alt="" className="max-w-full max-h-full object-contain" />}
          {busy && <div className="absolute inset-0 bg-white/70 flex items-center justify-center text-xs">Uploading…</div>}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnGhost} disabled={busy} onClick={() => file.current.click()}>{value ? 'Replace' : 'Upload'} {video ? 'video' : 'picture'}</button>
            {value && <button type="button" className={btnGhost} disabled={busy} onClick={() => onChange('')}>Remove</button>}
          </div>
          <input ref={file} type="file" hidden accept={video ? 'video/mp4,video/webm' : 'image/*,.svg,.ico'} onChange={upload} />
          <input className={`${inp} !min-h-[36px] !py-1.5 text-xs text-gray-600`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={`${f.label}: address`} placeholder="…or paste a web address" />
          <span className="block text-[11px] text-gray-500">{f.hint ? `${f.hint} ` : ''}{video ? 'MP4 or WebM, up to 100 MB.' : 'JPG, PNG, WebP, SVG or GIF, up to 10 MB.'}</span>
        </div>
      </div>
    </div>
  )
}

/* ---------- lists ---------- */

const move = (list, i, by) => {
  const next = [...list]
  const [x] = next.splice(i, 1)
  next.splice(i + by, 0, x)
  return next
}

function ListField({ f, value, onChange, restore }) {
  const compact = f.fields.length <= 2 && f.fields.every((x) => x.type === 'text') // one row per item
  const [openAt, setOpenAt] = useState(null) // the item just added opens by itself
  const set = (i, v) => onChange(value.map((x, k) => (k === i ? v : x)))
  const add = () => { onChange([...value, fillItem(f.fields)]); setOpenAt(value.length) }
  const tools = (i) => !f.fixed && (
    <span className="flex items-center gap-0.5 flex-shrink-0">
      <IconBtn label="Move up" disabled={i === 0} onClick={() => onChange(move(value, i, -1))}>↑</IconBtn>
      <IconBtn label="Move down" disabled={i === value.length - 1} onClick={() => onChange(move(value, i, 1))}>↓</IconBtn>
      <IconBtn label="Remove" danger onClick={() => window.confirm(`Remove this ${f.itemLabel || 'item'}?`) && onChange(value.filter((_, k) => k !== i))}>×</IconBtn>
    </span>
  )

  return (
    <fieldset>
      <legend className="w-full flex items-baseline justify-between gap-3 mb-1.5"><span className="text-xs text-gray-600">{f.label}</span>{restore}</legend>
      {f.hint && <p className="text-[11px] text-gray-500 -mt-0.5 mb-2">{f.hint}</p>}
      <div className="space-y-2">
        {value.map((item, i) => compact ? (
          <div key={i} className="flex items-center gap-2">
            {f.fields.map((sub) => (
              <input key={sub.name} className={`${inp} ${f.fields.length === 2 && sub === f.fields[1] ? 'sm:max-w-[45%]' : ''}`} value={item[sub.name] ?? ''} aria-label={`${sub.label} ${i + 1}`}
                placeholder={sub.label} onChange={(e) => set(i, { ...item, [sub.name]: e.target.value })} />
            ))}
            {tools(i)}
          </div>
        ) : (
          <Item key={i} title={f.fixed ? f.itemTitles[i] : itemTitle(f, item, i)} tools={tools(i)} startOpen={f.fixed || openAt === i || value.length <= 4}>
            <div className="space-y-4">
              {f.fields.map((sub) => (
                <Field key={sub.name} f={sub} value={item[sub.name]} original={f.fixed ? f.default[i][sub.name] : undefined} onChange={(v) => set(i, { ...item, [sub.name]: v })} />
              ))}
            </div>
          </Item>
        ))}
        {value.length === 0 && <p className="text-sm text-gray-500 py-2">Nothing here yet{f.fixed ? '.' : ', so this part of the page is hidden.'}</p>}
      </div>
      {!f.fixed && <button type="button" className={`${btnGhost} mt-3`} onClick={add}>+ Add {f.itemLabel || 'item'}</button>}
    </fieldset>
  )
}

function itemTitle(f, item, i) {
  const name = item[f.titleField] || item.title || item.label || item.text || ''
  const label = f.itemLabel ? f.itemLabel[0].toUpperCase() + f.itemLabel.slice(1) : 'Item'
  return name ? `${i + 1}. ${name}` : `${label} ${i + 1}`
}

function Item({ title, tools, startOpen, children }) {
  const [open, setOpen] = useState(startOpen)
  return (
    <div className="rounded-lg border border-gray-200 bg-canvas/50">
      <div className="flex items-center gap-2 pl-3 pr-1.5 py-1.5">
        <button type="button" className="flex-1 min-w-0 flex items-center gap-2 text-left text-sm py-1.5" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={`text-gray-400 text-xs transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
          <span className="truncate">{title}</span>
        </button>
        {tools}
      </div>
      {open && <div className="px-4 pb-4 pt-1 border-t border-gray-200">{children}</div>}
    </div>
  )
}

const IconBtn = ({ label, danger, children, ...props }) => (
  <button type="button" aria-label={label} title={label} {...props}
    className={`w-8 h-8 rounded-md text-sm flex items-center justify-center transition-colors disabled:opacity-25 disabled:pointer-events-none ${danger ? 'text-gray-500 hover:bg-red-50 hover:text-red-600' : 'text-gray-500 hover:bg-gray-100 hover:text-black'}`}>
    {children}
  </button>
)
