import { useState } from 'react'
import { Link } from 'react-router-dom'
import FloatingField from '../components/FloatingField.jsx'
import { api } from '../lib/api.js'
import { useSettings } from '../context/SettingsContext.jsx'
import Reveal from '../components/Reveal.jsx'

const TOPICS = ['Order help', 'Product advice', 'Wholesale', 'Something else']
const HELP = [
  ['Getting started', 'How much to use and how to wash.', '/getting-started'],
  ['Shipping & returns', 'Delivery times, costs and our 30-day returns.', '/shipping'],
  ['FAQs', 'Quick answers to common questions.', '/faq'],
]

export default function Contact() {
  const { contact_email: email, contact_phone: phone, business_hours: hours } = useSettings()
  const DETAILS = [
    ['Email', email, `mailto:${email}`],
    ['Phone', phone, `tel:${phone.replace(/[^+\d]/g, '')}`],
    ['Hours', hours, null],
  ]
  const [topic, setTopic] = useState(TOPICS[0])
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
        <p className="label mb-4 animate-fade-up">Contact</p>
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-light leading-[1.05] tracking-tight max-w-4xl animate-fade-up">
          Let's talk <span className="text-accent-dark">shine</span>
        </h1>
        <p className="mt-6 text-gray-600 text-base lg:text-lg max-w-xl leading-relaxed">
          Questions about a product, an order or working together? Send us a note and a real person will reply within one business day.
        </p>
      </div>

      {/* Split card */}
      <div className="page-x pb-16 lg:pb-24">
        <div className="grid lg:grid-cols-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,.25)]">
          {/* Info panel */}
          <aside className="relative lg:col-span-2 bg-ink text-white p-8 lg:p-12 overflow-hidden">
            <div aria-hidden className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-accent/30 blur-[90px] animate-glow" />
            <div aria-hidden className="absolute -bottom-16 -left-10 w-56 h-56 rounded-full border border-accent/30" />
            <div aria-hidden className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full border border-accent/15" />
            <div className="relative h-full flex flex-col">
              <span className="self-start bg-white px-3 py-2 mb-10"><img src="/logo.png" alt="EcoGloss" className="h-5 w-auto" /></span>
              <h2 className="text-2xl lg:text-3xl font-light leading-snug mb-10">We'd love to hear from you.</h2>
              <dl className="space-y-7">
                {DETAILS.map(([k, v, href]) => (
                  <div key={k}>
                    <dt className="text-xs uppercase tracking-wider text-white/50 mb-1">{k}</dt>
                    <dd className="text-base lg:text-lg">
                      {href ? <a href={href} className="hover:text-accent transition-colors">{v}</a> : v}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto pt-12 flex items-center gap-3 text-sm text-white/70">
                <span className="relative flex w-2.5 h-2.5"><span className="absolute inset-0 rounded-full bg-accent animate-ping opacity-60" /><span className="relative w-2.5 h-2.5 rounded-full bg-accent" /></span>
                Typically replies within 1 business day
              </div>
            </div>
          </aside>

          {/* Form */}
          <div className="lg:col-span-3 bg-white p-8 lg:p-14">
            {sent ? (
              <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center animate-fade-up">
                <div className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center mb-8">
                  <svg viewBox="0 0 24 24" className="w-9 h-9 text-accent-dark" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" style={{ strokeDasharray: 30, strokeDashoffset: 30, animation: 'dash .7s .2s ease-out forwards' }} />
                  </svg>
                </div>
                <h2 className="text-3xl font-light mb-3">Message sent.</h2>
                <p className="text-gray-600 max-w-sm mb-8">Thanks — we'll get back to you about "{topic.toLowerCase()}" very soon.</p>
                <button className="btn-outline" onClick={() => setSent(false)}>Send another</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-9">
                <fieldset>
                  <legend className="label mb-4">What's it about?</legend>
                  <div className="flex flex-wrap gap-2">
                    {TOPICS.map((t) => (
                      <button type="button" key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}
                        className={`text-sm px-4 py-2 rounded-full border transition-all duration-300 ${topic === t ? 'bg-black text-white border-black' : 'border-gray-300 text-gray-700 hover:border-black'}`}>
                        {t}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-9">
                  <FloatingField id="name" label="Your name" required autoComplete="name" />
                  <FloatingField id="email" label="Email address" type="email" required autoComplete="email" />
                </div>
                <FloatingField id="message" label="How can we help?" textarea required />
                {error && <p role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">{error}</p>}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-gray-500 max-w-xs">By sending, you agree to our <Link to="/privacy" className="underline underline-offset-2 hover:text-black">privacy policy</Link>.</p>
                  <button className="btn group gap-3" disabled={busy}>{busy ? 'Sending…' : 'Send message'} <span className="transition-transform duration-300 group-hover:translate-x-1">→</span></button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Quick help */}
      <div className="bg-white border-t border-gray-200">
        <div className="page-x py-16 lg:py-20">
          <p className="label mb-8">Looking for a quick answer?</p>
          <div className="grid md:grid-cols-3 gap-px bg-gray-200 border border-gray-200">
            {HELP.map(([t, d, to], i) => (
              <Reveal key={t} delay={i * 100} className="bg-white">
                <Link to={to} className="group block p-8 h-full transition-colors duration-500 hover:bg-[#faffef]">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg lg:text-xl font-normal">{t}</h3>
                    <span className="text-xl transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent-dark">→</span>
                  </div>
                  <p className="text-sm text-gray-600">{d}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
