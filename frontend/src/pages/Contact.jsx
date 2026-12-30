import { useState } from 'react'
import FloatingField from '../components/FloatingField.jsx'
import RichText, { SmartLink } from '../components/RichText.jsx'
import { api } from '../lib/api.js'
import { useContent, useFill } from '../context/ContentContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'
import Reveal from '../components/Reveal.jsx'

export default function Contact() {
  const { contact_email: email, contact_phone: phone, business_hours: hours } = useSettings()
  const c = useContent('contact')
  const brand = useContent('brand')
  const fill = useFill()
  const TOPICS = c.topics.map((t) => t.text).filter(Boolean)
  const HELP = c.help.map((h) => [h.title, h.text, h.link])
  const DETAILS = [
    ['Email', email, `mailto:${email}`],
    ['Phone', phone, `tel:${phone.replace(/[^+\d]/g, '')}`],
    ['Hours', hours, null],
  ]
  const [picked, setTopic] = useState(null)
  const topic = TOPICS.includes(picked) ? picked : TOPICS[0] || ''
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true); setError('')
    try {
      await api('/contact/', { method: 'POST', auth: false, body: { name: d.name, email: d.email, message: d.message, topic } })
      setSent(true)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div>
      {/* Header */}
      <div className="page-x pt-6 lg:pt-8 pb-12 lg:pb-16">
        {c.label && <p className="label mb-4 animate-fade-up">{c.label}</p>}
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-light leading-[1.05] tracking-tight max-w-4xl animate-fade-up">
          {c.title}{c.title_accent && <> <span className="text-accent-dark">{c.title_accent}</span></>}
        </h1>
        {c.intro && <p className="mt-6 text-gray-600 text-base lg:text-lg max-w-xl leading-relaxed whitespace-pre-line">{c.intro}</p>}
      </div>

      {/* Split card */}
      <div className="page-x pb-16 lg:pb-24">
        <div className="grid lg:grid-cols-5 max-w-5xl mx-auto shadow-[0_30px_80px_-30px_rgba(0,0,0,.25)]">
          {/* Info panel */}
          <aside className="relative lg:col-span-2 bg-ink text-white p-7 lg:p-10 overflow-hidden">
            <div aria-hidden className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-accent/30 blur-[90px] animate-glow" />
            <div aria-hidden className="absolute -bottom-16 -left-10 w-56 h-56 rounded-full border border-accent/30" />
            <div aria-hidden className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full border border-accent/15" />
            <div className="relative h-full flex flex-col">
              <span className="self-start bg-white px-3 py-2 mb-8"><img src={brand.logo} alt={brand.site_name} className="h-5 w-auto max-w-[12rem]" /></span>
              <h2 className="text-2xl lg:text-[28px] font-light leading-snug mb-8">{c.panel_title}</h2>
              <dl className="space-y-5">
                {DETAILS.map(([k, v, href]) => (
                  <div key={k}>
                    <dt className="text-xs uppercase tracking-wider text-white/50 mb-1">{k}</dt>
                    <dd className="text-base">
                      {href ? <a href={href} className="hover:text-accent transition-colors">{v}</a> : v}
                    </dd>
                  </div>
                ))}
              </dl>
              {c.reply_note && <div className="mt-auto pt-10 flex items-center gap-3 text-sm text-white/70">
                <span className="relative flex w-2.5 h-2.5"><span className="absolute inset-0 rounded-full bg-accent animate-ping opacity-60" /><span className="relative w-2.5 h-2.5 rounded-full bg-accent" /></span>
                {c.reply_note}
              </div>}
            </div>
          </aside>

          {/* Form */}
          <div className="lg:col-span-3 bg-white p-7 lg:p-10">
            {sent ? (
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center animate-fade-up">
                <div className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center mb-8">
                  <svg viewBox="0 0 24 24" className="w-9 h-9 text-accent-dark" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" style={{ strokeDasharray: 30, strokeDashoffset: 30, animation: 'dash .7s .2s ease-out forwards' }} />
                  </svg>
                </div>
                <h2 className="text-3xl font-light mb-3">{c.sent_title}</h2>
                <p className="text-gray-600 max-w-sm mb-8">{fill(c.sent_text, { topic: topic.toLowerCase() })}</p>
                <button className="btn-outline" onClick={() => setSent(false)}>Send another</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-7">
                {TOPICS.length > 0 && <fieldset>
                  <legend className="label mb-4">{c.topics_label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {TOPICS.map((t) => (
                      <button type="button" key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}
                        className={`text-sm px-4 py-2 rounded-full border transition-all duration-300 ${topic === t ? 'bg-black text-white border-black' : 'border-gray-300 text-gray-700 hover:border-black'}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </fieldset>}
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-7">
                  <FloatingField id="name" label={c.name_label} required autoComplete="name" />
                  <FloatingField id="email" label={c.email_label} type="email" required autoComplete="email" />
                </div>
                <FloatingField id="message" label={c.message_label} textarea rows={4} required />
                {error && <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</p>}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-gray-500 max-w-xs [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-black"><RichText inline>{c.privacy_note}</RichText></p>
                  <button className="btn group gap-3" disabled={busy}>{busy ? 'Sending…' : c.button_label} <span className="transition-transform duration-300 group-hover:translate-x-1">→</span></button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Quick help */}
      {HELP.length > 0 && <div className="bg-white border-t border-gray-200">
        <div className="page-x py-16 lg:py-20">
          {c.help_label && <p className="label mb-8">{c.help_label}</p>}
          <div className={`grid ${HELP.length === 2 ? 'md:grid-cols-2' : HELP.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'} gap-px bg-gray-200 border border-gray-200`}>
            {HELP.map(([t, d, to], i) => (
              <Reveal key={i} delay={i * 100} className="bg-white">
                <SmartLink to={to} className="group block p-8 h-full transition-colors duration-500 hover:bg-[#faffef]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg lg:text-xl font-normal">{t}</h3>
                    <span className="text-xl transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent-dark">→</span>
                  </div>
                  <p className="text-sm text-gray-600">{d}</p>
                </SmartLink>
              </Reveal>
            ))}
          </div>
        </div>
      </div>}
    </div>
  )
}
