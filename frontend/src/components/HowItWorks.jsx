import Reveal from './Reveal.jsx'

const STEPS = [
  ['01', 'Rinse', 'Rinse your vehicle thoroughly with water to remove loose dirt and debris.'],
  ['02', 'Mix', 'Add 1-2 oz of EcoGloss to a bucket of water or foam cannon. Mix well.'],
  ['03', 'Wash', 'Apply foam and gently wash using a microfiber mitt. Work from top to bottom.'],
  ['04', 'Rinse & Dry', 'Rinse thoroughly and dry with a clean microfiber towel for a streak-free shine.'],
]

export default function HowItWorks() {
  return (
    <section id="ritual" className="bg-white border-b border-gray-200 scroll-mt-20">
      <div className="page-x py-20 lg:py-28">
        <Reveal>
          <p className="label mb-4">The ritual</p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-light mb-12 lg:mb-20">Four steps to showroom shine.</h2>
        </Reveal>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {STEPS.map(([n, t, d], i) => (
            <Reveal key={n} delay={i * 120} className="group relative pt-8 border-t border-gray-300 hover:border-accent transition-colors duration-500">
              <span className="block text-7xl lg:text-8xl font-extralight text-outline mb-6 transition-transform duration-500 group-hover:-translate-y-1">{n}</span>
              <h3 className="text-xl lg:text-2xl font-normal mb-3">{t}</h3>
              <p className="text-sm lg:text-base text-gray-600 leading-relaxed max-w-sm">{d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
