import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useFill } from '../context/ContentContext.jsx'

// Text the admin writes in Admin → Website content, with a little formatting:
//   an empty line starts a new paragraph       ### Heading
//   - a bullet point                           1. a numbered step
//   **bold**                                   [link text](/page or https://…)
// Placeholders such as {fee} are filled in from Admin → Settings.

const SAFE = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i

/** A link to a page of the site, or to an outside address. Anything else isn't a link the site will follow. */
export function SmartLink({ to = '', className, children, ...rest }) {
  const href = String(to).trim()
  if (!SAFE.test(href)) return <span className={className}>{children}</span>
  if (href.startsWith('/')) return <Link to={href} className={className} {...rest}>{children}</Link>
  const external = /^https?:/i.test(href)
  return <a href={href} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>{children}</a>
}

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g

export function Inline({ text: raw, strongClass = 'font-medium text-black', linkClass = 'underline underline-offset-4 hover:text-accent-dark' }) {
  const text = String(raw ?? '')
  const out = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(m[1] !== undefined
      ? <strong key={m.index} className={strongClass}><Inline text={m[1]} linkClass={linkClass} /></strong>
      : <SmartLink key={m.index} to={m[3]} className={linkClass}>{m[2]}</SmartLink>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out.map((x, i) => <Fragment key={i}>{x}</Fragment>)}</>
}

function blocks(text) {
  const out = []
  for (const raw of String(text).split('\n')) {
    const line = raw.trimEnd()
    const prev = out[out.length - 1]
    let m
    if (!line.trim()) out.push({ type: 'gap' })
    else if ((m = line.match(/^#{2,4}\s+(.*)/))) out.push({ type: 'h3', text: m[1] })
    else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) prev?.type === 'ul' ? prev.items.push(m[1]) : out.push({ type: 'ul', items: [m[1]] })
    else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) prev?.type === 'ol' ? prev.items.push(m[1]) : out.push({ type: 'ol', items: [m[1]] })
    else if (prev?.type === 'p') prev.text += `\n${line}`
    else out.push({ type: 'p', text: line })
  }
  return out.filter((b) => b.type !== 'gap')
}

const text = 'text-sm lg:text-base text-gray-600 leading-relaxed'

/** `inline`: one line of text, without paragraphs or lists. */
export default function RichText({ children, inline, className = '' }) {
  const fill = useFill()
  const value = fill(children || '')
  if (inline) return <Inline text={value} />
  const list = blocks(value)
  return (
    <div className={className}>
      {list.map((b, i) => {
        const space = i === 0 ? '' : list[i - 1].type === 'h3' ? 'mt-3' : b.type === 'h3' ? 'mt-8' : 'mt-5'
        if (b.type === 'h3') return <h3 key={i} className={`text-base font-medium text-black ${space}`}><Inline text={b.text} /></h3>
        if (b.type === 'p') return <p key={i} className={`${text} whitespace-pre-line ${space}`}><Inline text={b.text} /></p>
        if (b.type === 'ul') return (
          <ul key={i} className={`space-y-3 ${space}`}>
            {b.items.map((t, k) => <li key={k} className={`flex gap-3 ${text}`}><span aria-hidden className="mt-2 w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" /><span><Inline text={t} /></span></li>)}
          </ul>
        )
        return (
          <ol key={i} className={`space-y-3 ${space}`}>
            {b.items.map((t, k) => (
              <li key={k} className={`flex gap-4 ${text}`}>
                <span className="flex-shrink-0 w-7 h-7 rounded-full bg-white border border-gray-300 text-xs text-black flex items-center justify-center">{k + 1}</span>
                <span className="pt-0.5"><Inline text={t} /></span>
              </li>
            ))}
          </ol>
        )
      })}
    </div>
  )
}
