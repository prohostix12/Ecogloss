import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useContent } from '../context/ContentContext.jsx'
import useFetch from '../lib/useFetch.js'

// The admin edits the questions (Admin → FAQs). These are only shown if they can't be loaded.
const FALLBACK = [
  ['What makes EcoGloss different?', 'EcoGloss car shampoos are formulated with premium pH-balanced ingredients that safely clean all paint types while protecting ceramic coatings and wax finishes. Our eco-friendly, biodegradable formula delivers professional results without harming the environment.'],
  ['How do I use EcoGloss shampoo?', 'Add the recommended amount to a bucket of water, or dilute in a foam cannon. Rinse the vehicle first, wash panel by panel from top to bottom, then rinse thoroughly and dry with a clean microfibre towel.'],
  ['Is it safe for all car finishes?', 'Yes. EcoGloss is pH-balanced and safe on paint, clear coat, ceramic coatings, wax and sealants, as well as glass, trim and wheels.'],
  ['How much product should I use per wash?', 'Our concentrated formula goes a long way: roughly 30 ml (two capfuls) in a 10 L bucket. For foam cannons use 30–50 ml topped up with water.'],
  ['Can it be used with foam cannons?', 'Absolutely. EcoGloss produces thick, clinging foam with foam cannons, and works just as well with wash mitts or the traditional bucket method.'],
].map(([question, answer], i) => ({ id: `f${i}`, question, answer }))

const SHORT = 5 // the home and support pages show this many, with a link to the rest

export function FAQItem({ q, a, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-gray-200">
      <button className="w-full flex items-center justify-between py-4 text-left group hover:opacity-70 transition-opacity" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="text-[15px] lg:text-base font-normal text-black pr-6 md:pr-8">{q}</span>
        <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-light transition-colors ${open ? 'bg-black text-white' : 'bg-gray-200 text-black'}`}>{open ? '−' : '+'}</span>
      </button>
      <div className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <p className="pb-5 text-sm text-gray-600 leading-relaxed max-w-3xl whitespace-pre-line">{a}</p>
        </div>
      </div>
    </div>
  )
}

/** `showAll`: a short list with a "View all" link (home, support). Without it, every question (the FAQ page). */
export default function FAQ({ showAll = true }) {
  const { data, error } = useFetch('/faqs/')
  const c = useContent('faq')
  const all = error ? FALLBACK : data
  if (!all) return <div className="bg-white min-h-[24rem]" aria-busy="true" />
  if (!all.length) return null // the admin has hidden every question
  const items = showAll ? all.slice(0, SHORT) : all
  return (
    <div className="bg-white">
      <div className="page-x py-12 lg:py-16">
        <div className="max-w-3xl mx-auto">
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-light text-black text-center mb-4 lg:mb-6">{c.title}</h2>
        <div>{items.map((f, i) => <FAQItem key={f.id} q={f.question} a={f.answer} defaultOpen={i === 0} />)}</div>
        {showAll && <p className="mt-6 text-center"><Link to="/faq" className="text-sm underline underline-offset-4 hover:text-accent-dark transition-colors">{c.view_all}</Link></p>}
        </div>
      </div>
    </div>
  )
}
