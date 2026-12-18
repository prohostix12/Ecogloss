import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import Reveal from '../components/Reveal.jsx'
import { Spinner } from '../components/ui.jsx'
import { freeShippingText, useSettings } from '../context/SettingsContext.jsx'
import { money } from '../lib/api.js'
import useFetch from '../lib/useFetch.js'

// Placeholder copy until the client supplies final text. It only repeats what the rest of the site already says.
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

const FORMULA = [
  ['shield', 'pH-balanced', 'Gentle on every paint type, and safe for ceramic coatings, wax and clear coat. It cleans the car without stripping its protection.'],
  ['leaf', 'Plant-based', 'Made with plant-based, biodegradable surfactants that break down naturally after they leave your driveway.'],
  ['drop', 'Concentrated', 'A little goes a long way, so every bottle gives you more washes and less plastic to throw away.'],
  ['foam', 'Thick, rich foam', 'Clings to the car and lifts dirt and grime away without scratching. Use it with a foam cannon, a wash mitt or a simple bucket.'],
]

const FOR = [
  ['At home', 'Weekend washes on the driveway with a bucket and mitt. Easy to use, and safe on the car you care about.'],
  ['Enthusiasts', 'Foam cannon fans and anyone who looks after a coated or waxed car. Thick foam and a finish you can see.'],
  ['Detailers & car washes', 'Professional results for studios, car washes and fleets, with larger packs and volume pricing on request.'],
]

const STEPS = [['Rinse', 'Rinse off loose dirt and dust.'], ['Mix', 'Add EcoGloss to a bucket of water or a foam cannon.'], ['Wash', 'Foam up and wash from the top down with a microfibre mitt.'], ['Dry', 'Rinse again and dry with a clean microfibre towel.']]

export default function About() {
  const settings = useSettings()
  const free = freeShippingText(settings)
  const { data, loading } = useFetch('/products/?is_featured=true')
  const products = data?.results?.slice(0, 4) || []
  const PROMISES = [
    ['lock', 'Secure payment', 'Pay online by UPI, card, net banking or wallet, or choose cash on delivery.'],
    ['truck', 'Delivered across India', `We check your PIN code at checkout. ${free ? `${free}.` : `Shipping is a flat ${money(settings.flat_shipping)} per order.`}`],
    ['back', 'Easy returns', 'Unopened products can be returned within 30 days of delivery for a full refund.'],
    ['chat', 'Real help', 'Questions about a product or an order? A real person replies within one business day.'],
  ]

  return (
    <div>
      {/* Intro */}
      <section className="page-x pt-6 lg:pt-8 pb-16 lg:pb-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div>
          <p className="label mb-2">About</p>
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light leading-tight tracking-tight">About EcoGloss</h1>
          <p className="mt-6 text-base lg:text-lg text-gray-600 leading-relaxed max-w-xl">EcoGloss makes premium car-care products that bring back showroom shine without harming the planet.</p>
          <p className="mt-4 text-base lg:text-lg text-gray-600 leading-relaxed max-w-xl">We started with a simple idea: a professional-grade wash shouldn't cost the environment. So every formula is pH-balanced, plant-based and biodegradable, and concentrated so each bottle goes further.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/products" className="btn">Shop products</Link>
            <Link to="/contact" className="btn-outline">Contact us</Link>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden bg-ink">
          <img src="/product/bg-video-poster.jpg" alt="A car covered in EcoGloss foam being washed with a foam cannon" className="absolute inset-0 w-full h-full object-cover" />
        </div>
      </section>

      {/* What goes into every bottle */}
      <section className="bg-white border-y border-gray-200">
        <div className="page-x py-16 lg:py-24">
          <Reveal>
            <p className="label mb-3">The formula</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light max-w-2xl">What goes into every bottle</h2>
          </Reveal>
          <div className="mt-10 lg:mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {FORMULA.map(([k, title, text], i) => (
              <Reveal key={title} delay={i * 100} className="border-t border-gray-300 pt-6">
                <span className="text-accent-dark">{Icons[k]}</span>
                <h3 className="mt-4 text-lg lg:text-xl">{title}</h3>
                <p className="mt-2 text-sm lg:text-base text-gray-600 leading-relaxed">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="page-x py-16 lg:py-24">
        <Reveal>
          <p className="label mb-3">Who it's for</p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light max-w-2xl">Made for every kind of wash</h2>
        </Reveal>
        <div className="mt-10 lg:mt-14 grid md:grid-cols-3 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
          {FOR.map(([title, text], i) => (
            <Reveal key={title} delay={i * 100} className="bg-white p-6 lg:p-8 flex flex-col">
              <span className="text-5xl font-extralight text-outline">0{i + 1}</span>
              <h3 className="mt-5 text-xl lg:text-2xl">{title}</h3>
              <p className="mt-3 text-sm lg:text-base text-gray-600 leading-relaxed">{text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* How to use */}
      <section className="bg-ink text-white">
        <div className="page-x py-16 lg:py-24 grid lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16">
          <Reveal>
            <p className="text-xs uppercase tracking-wider text-white/60 mb-3">How to use it</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light">A showroom finish in four steps</h2>
            <Link to="/getting-started" className="mt-6 inline-block text-sm font-medium underline underline-offset-4 text-accent hover:text-white">Read the full guide</Link>
          </Reveal>
          <ol className="grid sm:grid-cols-2 gap-x-10 gap-y-8">
            {STEPS.map(([title, text], i) => (
              <Reveal key={title} delay={i * 100} className="border-t border-white/15 pt-5">
                <li className="list-none">
                  <span className="text-sm text-accent">Step {i + 1}</span>
                  <h3 className="mt-2 text-lg lg:text-xl">{title}</h3>
                  <p className="mt-1.5 text-sm lg:text-base text-white/70 leading-relaxed">{text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* The range */}
      <section className="page-x py-16 lg:py-24">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            <p className="label mb-3">The range</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light">Find your EcoGloss</h2>
          </div>
          <Link to="/products" className="flex-shrink-0 text-sm lg:text-base underline underline-offset-4 hover:text-accent-dark">View all</Link>
        </div>
        {loading ? <Spinner /> : products.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      {/* Shopping with us */}
      <section className="bg-white border-t border-gray-200">
        <div className="page-x py-14 lg:py-20">
          <h2 className="sr-only">Shopping with EcoGloss</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {PROMISES.map(([k, title, text]) => (
              <div key={title} className="flex gap-4">
                <span className="flex-shrink-0 w-12 h-12 rounded-full bg-canvas flex items-center justify-center text-accent-dark">{Icons[k]}</span>
                <div>
                  <h3 className="text-base font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
