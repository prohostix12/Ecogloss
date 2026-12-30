import { useContent } from '../context/ContentContext.jsx'
import Reveal from './Reveal.jsx'

export default function HowItWorks() {
  const c = useContent('home')
  const STEPS = c.steps.map((s, i) => [String(i + 1).padStart(2, '0'), s.title, s.text])
  if (!STEPS.length && !c.steps_title) return null
  return (
    <section id="ritual" className="bg-white border-b border-gray-200 scroll-mt-20">
      <div className="page-x py-20 lg:py-28">
        <Reveal>
          {c.steps_label && <p className="label mb-4">{c.steps_label}</p>}
          <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-light mb-12 lg:mb-20">{c.steps_title}</h2>
        </Reveal>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {STEPS.map(([n, t, d], i) => (
            <Reveal key={n} delay={i * 120} className="group relative pt-8 border-t border-gray-300 hover:border-accent transition-colors duration-500">
              <span className="block text-7xl lg:text-8xl font-extralight text-outline mb-6 transition-transform duration-500 group-hover:-translate-y-1">{n}</span>
              <h3 className="text-xl lg:text-2xl font-normal mb-3">{t}</h3>
              <p className="text-sm lg:text-base text-gray-600 leading-relaxed max-w-sm whitespace-pre-line">{d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
