import { Link } from 'react-router-dom'
import FAQ from '../components/FAQ.jsx'
import ProductCard from '../components/ProductCard.jsx'
import ProductHero from '../components/ProductHero.jsx'
import HowItWorks from '../components/HowItWorks.jsx'
import Marquee from '../components/Marquee.jsx'
import Reveal from '../components/Reveal.jsx'
import { Spinner } from '../components/ui.jsx'
import useFetch from '../lib/useFetch.js'

// The product whose photo shows the two hero bottles (product/2.jpg); they land in it on scroll
const BOTTLE_CARD = 'foam-cannon'

const FEATURES = [
  ['PREMIUM FORMULA', 'pH-Balanced Protection', 'Our advanced pH-balanced formula is gentle on all paint types while delivering professional-grade cleaning power. Safe for ceramic coatings, wax, and clear coat finishes.', 'Our advanced pH-balanced formula is gentle on all paint types while delivering professional-grade cleaning power. Safe for ceramic coatings and wax finishes.'],
  ['ECO-FRIENDLY', 'Biodegradable & Sustainable', 'Made with plant-based ingredients and eco-friendly surfactants that break down naturally. Our concentrated formula means less plastic waste and more washes per bottle.', 'Made with plant-based ingredients and eco-friendly surfactants that break down naturally. Our concentrated formula means less plastic waste.'],
  ['RICH FOAM', 'Thick Luxurious Lather', 'Creates a thick, rich foam that clings to surfaces, lifting dirt and grime without scratching. Works perfectly with foam cannons, wash mitts, or traditional bucket washing.', 'Creates a thick, rich foam that clings to surfaces, lifting dirt and grime without scratching. Works with foam cannons or traditional washing.'],
]

export default function Home() {
  const { data, loading } = useFetch('/products/?is_featured=true')

  return (
    <div className="w-full">
      <ProductHero />

      <Marquee />

      {/* Featured products (store entry point) */}
      <section className="page-x py-20 lg:py-28">
        <div className="flex items-end justify-between mb-10 lg:mb-14">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light">Shop the range</h2>
          <Link to="/products" className="text-sm lg:text-base underline underline-offset-4 hover:text-accent-dark transition-colors">View all</Link>
        </div>
        {loading ? <Spinner /> : (
          <div className={`grid grid-cols-2 ${data?.results?.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200`}>
            {data?.results?.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} landing={p.slug === BOTTLE_CARD} />)}
          </div>
        )}
      </section>

      {/* Features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-0 bg-white border-t border-b border-gray-200">
        {FEATURES.map(([label, title, body], i) => (
          <Reveal key={label} delay={i * 120} className={`px-6 lg:px-12 xl:px-16 py-12 lg:py-16 transition-colors duration-500 hover:bg-[#faffef] ${i < 2 ? 'border-r-0 md:border-r border-gray-200' : ''}`}>
            <p className="label mb-4 lg:mb-6">{label}</p>
            <h3 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-normal text-black mb-4 lg:mb-6">{title}</h3>
            <p className="text-sm lg:text-base text-gray-600 leading-relaxed max-w-md">{body}</p>
          </Reveal>
        ))}
      </div>

      {/* Video band */}
      <div className="w-full bg-black">
        <div className="relative w-full aspect-video max-md:aspect-auto">
          <video className="w-full h-full object-cover max-md:absolute max-md:inset-0" autoPlay muted loop playsInline preload="metadata" poster="/product/bg-video-poster.jpg">
            <source src="/product/bg-video.mp4" type="video/mp4" />
          </video>
          <div className="md:absolute md:bottom-0 md:left-0 md:right-0 relative bg-black/90 backdrop-blur-sm">
            <div className="page-x">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-0">
                {FEATURES.map(([label, title, , short], i) => (
                  <div key={label} className={`py-10 md:py-12 lg:py-16 ${i === 0 ? 'pr-0 md:pr-8 lg:pr-12' : i === 1 ? 'px-0 md:px-8 lg:px-12' : 'pl-0 md:pl-8 lg:pl-12'} ${i < 2 ? 'border-r-0 md:border-r border-white/10' : ''}`}>
                    <p className="text-xs text-white/60 uppercase tracking-wider mb-3 md:mb-4">{label}</p>
                    <h3 className="text-base sm:text-lg lg:text-xl font-normal text-white mb-3 md:mb-4">{title}</h3>
                    <p className="text-xs sm:text-sm text-white/70 leading-relaxed max-w-sm">{short}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <HowItWorks />

      <FAQ />
    </div>
  )
}
