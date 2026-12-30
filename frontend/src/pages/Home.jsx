import { Link } from 'react-router-dom'
import FAQ from '../components/FAQ.jsx'
import ProductCard from '../components/ProductCard.jsx'
import ProductHero from '../components/ProductHero.jsx'
import HowItWorks from '../components/HowItWorks.jsx'
import Marquee from '../components/Marquee.jsx'
import { Spinner } from '../components/ui.jsx'
import { useContent } from '../context/ContentContext.jsx'
import useFetch from '../lib/useFetch.js'

// The products whose bottles are in the 3D hero, and the hero product each one is (GROUP_KEYS in three/heroStage.js).
// Scrolled to, the bottles on show in the hero drop into their own card.
const BOTTLE_CARDS = { 'foam-cannon': 'utr-clr', 'premium-wash': 'pro', 'ecogloss-premium-car-shampoo': 'premium' }

export default function Home() {
  const { data, loading } = useFetch('/products/?is_featured=true')
  const c = useContent('home')
  const FEATURES = c.features.map((f) => [f.label, f.title, f.text])
  const cols = ['', 'md:grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3', 'md:grid-cols-4'][Math.min(FEATURES.length, 4)]

  return (
    <div className="w-full">
      <ProductHero />

      <Marquee />

      {/* Featured products (store entry point) */}
      <section className="page-x py-14 lg:py-20">
        <div className="max-w-5xl mx-auto">
        <div className="flex items-end justify-between mb-8 lg:mb-10">
          <h2 className="text-3xl lg:text-4xl font-light">{c.range_title}</h2>
          {c.range_link_label && <Link to="/products" className="text-sm lg:text-base underline underline-offset-4 hover:text-accent-dark transition-colors">{c.range_link_label}</Link>}
        </div>
        {loading ? <Spinner /> : (
          <div className={`grid grid-cols-2 ${data?.results?.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200`}>
            {data?.results?.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} landing={BOTTLE_CARDS[p.slug]} />)}
          </div>
        )}
        </div>
      </section>

      {/* Video band */}
      {(c.video || FEATURES.length > 0) && <div className="w-full bg-black">
        <div className="relative w-full aspect-video max-md:aspect-auto">
          {c.video ? (
            <video key={c.video} className="w-full h-full object-cover max-md:absolute max-md:inset-0" autoPlay muted loop playsInline preload="metadata" poster={c.video_poster || undefined}>
              <source src={c.video} type={/\.webm$/i.test(c.video) ? 'video/webm' : 'video/mp4'} />
            </video>
          ) : c.video_poster && <img src={c.video_poster} alt="" className="w-full h-full object-cover max-md:absolute max-md:inset-0" />}
          <div className="md:absolute md:bottom-0 md:left-0 md:right-0 relative bg-black/90 backdrop-blur-sm">
            <div className="page-x">
              <div className={`grid grid-cols-1 ${cols} gap-0`}>
                {FEATURES.map(([label, title, short], i) => (
                  <div key={i} className={`py-10 md:py-12 lg:py-16 ${i === 0 ? 'pr-0 md:pr-8 lg:pr-12' : i === FEATURES.length - 1 ? 'pl-0 md:pl-8 lg:pl-12' : 'px-0 md:px-8 lg:px-12'} ${i < FEATURES.length - 1 ? 'border-r-0 md:border-r border-white/10' : ''}`}>
                    <p className="text-xs text-white/60 uppercase tracking-wider mb-3 md:mb-4">{label}</p>
                    <h3 className="text-base sm:text-lg lg:text-xl font-normal text-white mb-3 md:mb-4">{title}</h3>
                    <p className="text-xs sm:text-sm text-white/70 leading-relaxed max-w-sm whitespace-pre-line">{short}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>}

      <HowItWorks />

      <FAQ />
    </div>
  )
}
