import Bubbles from './Bubbles.jsx'
import Parallax from './Parallax.jsx'

const HEADLINE = ['Bring back that', 'showroom glow with', 'every wash.']

// Original hero: centred word-reveal headline over drifting foam bubbles, then the two product images with parallax.
export default function ClassicHero() {
  return (
    <>
      <div className="relative text-center h-[42vh] min-h-[300px] flex items-center justify-center px-6 lg:px-12 xl:px-20 overflow-hidden">
        <Bubbles />
        <h1 className="relative text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-light leading-tight tracking-tight max-w-5xl">
          {HEADLINE.map((line, li) => (
            <span key={li} className="block">
              {line.split(' ').map((w, wi) => (
                <span key={wi} className="inline-block overflow-hidden align-bottom pb-1">
                  <span className="inline-block animate-word-in" style={{ animationDelay: `${(li * 3 + wi) * 110 + 150}ms` }}>
                    {w}{'\u00A0'}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        {['/product/1.jpg', '/product/2.jpg'].map((src, i) => (
          <Parallax key={src} src={src} alt="EcoGloss Car Shampoo Products" speed={i === 0 ? 0.1 : 0.16}
            className={`aspect-video ${i === 0 ? 'lg:border-r border-gray-300/50' : ''}`} />
        ))}
      </div>
    </>
  )
}
