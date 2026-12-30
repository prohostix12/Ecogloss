import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import Reveal from '../components/Reveal.jsx'
import { SmartLink } from '../components/RichText.jsx'
import { Spinner } from '../components/ui.jsx'
import { useContent, useFill } from '../context/ContentContext.jsx'
import useFetch from '../lib/useFetch.js'

// The words and picture come from Admin → Website content → About page.
const icon = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
const Icons = {
  shield: <svg {...icon}><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>,
  leaf: <svg {...icon}><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" /><path d="M5 19c3-4 6-6.5 9-8" /></svg>,
  drop: <svg {...icon}><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z" /><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" /></svg>,
  foam: <svg {...icon}><circle cx="8" cy="14" r="4" /><circle cx="15.5" cy="9.5" r="3.5" /><circle cx="17" cy="17" r="2.5" /></svg>,
  lock: <svg {...icon}><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>,
  truck: <svg {...icon}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></svg>,
  back: <svg {...icon}><path d="M9 7L4 12l5 5" /><path d="M4 12h11a5 5 0 0 1 0 10h-2" /></svg>,
  chat: <svg {...icon}><path d="M4 5h16v11H9l-5 4V5z" /><path d="M8 10h8M8 13h5" /></svg>,
}

export default function About() {
  const c = useContent('about')
  const fill = useFill()
  const { data, loading } = useFetch('/products/?is_featured=true')
  const products = data?.results?.slice(0, 4) || []
  const FORMULA = c.formula.map((f) => [f.icon, f.title, f.text])
  const FOR = c.for.map((f) => [f.title, f.text])
  const STEPS = c.steps.map((s) => [s.title, s.text])
  const PROMISES = c.promises.map((p) => [p.icon, p.title, fill(p.text)])
  const paras = c.intro.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean)

  return (
    <div>
      {/* Intro */}
      <section className="page-x pt-6 lg:pt-8 pb-16 lg:pb-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div>
          {c.label && <p className="label mb-2">{c.label}</p>}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light leading-tight tracking-tight">{c.title}</h1>
          {paras.map((t, i) => <p key={i} className={`${i ? 'mt-4' : 'mt-6'} text-base lg:text-lg text-gray-600 leading-relaxed max-w-xl whitespace-pre-line`}>{t}</p>)}
          {(c.button_label || c.second_label) && (
            <div className="mt-8 flex flex-wrap gap-3">
              {c.button_label && <SmartLink to={c.button_link} className="btn">{c.button_label}</SmartLink>}
              {c.second_label && <SmartLink to={c.second_link} className="btn-outline">{c.second_label}</SmartLink>}
            </div>
          )}
        </div>
        {c.image && (
          <div className="relative aspect-[4/3] overflow-hidden bg-ink">
            <img src={c.image} alt={c.image_alt} className="absolute inset-0 w-full h-full object-cover" />
          </div>
        )}
      </section>

      {/* What goes into every bottle */}
      {FORMULA.length > 0 && <section className="bg-white border-y border-gray-200">
        <div className="page-x py-16 lg:py-24">
          <Reveal>
            {c.formula_label && <p className="label mb-3">{c.formula_label}</p>}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light max-w-2xl">{c.formula_title}</h2>
          </Reveal>
          <div className="mt-10 lg:mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {FORMULA.map(([k, title, text], i) => (
              <Reveal key={i} delay={i * 100} className="border-t border-gray-300 pt-6">
                <span className="text-accent-dark">{Icons[k]}</span>
                <h3 className="mt-4 text-lg lg:text-xl">{title}</h3>
                <p className="mt-2 text-sm lg:text-base text-gray-600 leading-relaxed whitespace-pre-line">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>}

      {/* Who it's for */}
      {FOR.length > 0 && <section className="page-x py-16 lg:py-24">
        <Reveal>
          {c.for_label && <p className="label mb-3">{c.for_label}</p>}
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light max-w-2xl">{c.for_title}</h2>
        </Reveal>
        <div className={`mt-10 lg:mt-14 grid ${FOR.length === 2 ? 'md:grid-cols-2' : FOR.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'} gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200`}>
          {FOR.map(([title, text], i) => (
            <Reveal key={i} delay={i * 100} className="bg-white p-6 lg:p-8 flex flex-col">
              <span className="text-5xl font-extralight text-outline">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-5 text-xl lg:text-2xl">{title}</h3>
              <p className="mt-3 text-sm lg:text-base text-gray-600 leading-relaxed whitespace-pre-line">{text}</p>
            </Reveal>
          ))}
        </div>
      </section>}

      {/* How to use */}
      {STEPS.length > 0 && <section className="bg-ink text-white">
        <div className="page-x py-16 lg:py-24 grid lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16">
          <Reveal>
            {c.steps_label && <p className="text-xs uppercase tracking-wider text-white/60 mb-3">{c.steps_label}</p>}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light">{c.steps_title}</h2>
            {c.steps_link_label && <SmartLink to={c.steps_link} className="mt-6 inline-block text-sm font-medium underline underline-offset-4 text-accent hover:text-white">{c.steps_link_label}</SmartLink>}
          </Reveal>
          <ol className="grid sm:grid-cols-2 gap-x-10 gap-y-8">
            {STEPS.map(([title, text], i) => (
              <Reveal key={i} delay={i * 100} className="border-t border-white/15 pt-5">
                <li className="list-none">
                  <span className="text-sm text-accent">Step {i + 1}</span>
                  <h3 className="mt-2 text-lg lg:text-xl">{title}</h3>
                  <p className="mt-1.5 text-sm lg:text-base text-white/70 leading-relaxed whitespace-pre-line">{text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>}

      {/* The range */}
      <section className="page-x py-16 lg:py-24">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            {c.range_label && <p className="label mb-3">{c.range_label}</p>}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light">{c.range_title}</h2>
          </div>
          {c.range_link_label && <Link to="/products" className="flex-shrink-0 text-sm lg:text-base underline underline-offset-4 hover:text-accent-dark">{c.range_link_label}</Link>}
        </div>
        {loading ? <Spinner /> : products.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      {/* Shopping with us */}
      {PROMISES.length > 0 && <section className="bg-white border-t border-gray-200">
        <div className="page-x py-14 lg:py-20">
          <h2 className="sr-only">Shopping with EcoGloss</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {PROMISES.map(([k, title, text], i) => (
              <div key={i} className="flex gap-4">
                <span className="flex-shrink-0 w-12 h-12 rounded-full bg-canvas flex items-center justify-center text-accent-dark">{Icons[k]}</span>
                <div>
                  <h3 className="text-base font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>}
    </div>
  )
}
