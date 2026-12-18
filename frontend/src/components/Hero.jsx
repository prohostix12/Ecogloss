import { Link } from 'react-router-dom'

const LINES = ['Bring back that', 'showroom glow with', 'every wash.']
const TAGS = ['pH-Balanced', 'Biodegradable', 'Rich Foam']

// Full-screen immersive hero: brand video, left-aligned copy, big light headline, tracked white CTA.
export default function Hero() {
  let n = 0
  return (
    <section className="relative h-[calc(100svh-4rem)] lg:h-[calc(100svh-5rem)] min-h-[560px] bg-black overflow-hidden text-white">
      <video className="absolute inset-0 w-full h-full object-cover object-[70%_50%] animate-kenburns" autoPlay muted loop playsInline preload="auto" poster="/product/1.jpg">
        <source src="/product/bg-video.mp4" type="video/mp4" />
      </video>
      {/* Legibility + mood */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/10" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
      <div aria-hidden className="absolute -bottom-40 -left-32 w-[34rem] h-[34rem] rounded-full bg-accent/25 blur-[120px] animate-glow" />

      <div className="relative h-full page-x flex flex-col justify-center">
        <p className="animate-fade-up text-xs sm:text-sm uppercase tracking-[0.3em] text-accent mb-6 lg:mb-8">Eco-friendly car care</p>

        <h1 className="text-[2.1rem] sm:text-5xl md:text-6xl lg:text-[4.25rem] xl:text-7xl font-light leading-[1.06] tracking-tight">
          {LINES.map((line) => (
            <span key={line} className="block sm:whitespace-nowrap">
              {line.split(' ').map((w) => (
                <span key={w + n} className="inline-block overflow-hidden align-bottom pb-1">
                  <span className="inline-block animate-word-in" style={{ animationDelay: `${n++ * 110 + 200}ms` }}>{w}&nbsp;</span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        <p className="animate-fade-up mt-6 lg:mt-8 text-base lg:text-lg text-white/80 max-w-md leading-relaxed" style={{ animationDelay: '900ms' }}>
          pH-balanced, plant-based and biodegradable. Thick, luxurious foam that is gentle on every finish.
        </p>

        <div className="animate-fade-up mt-8 lg:mt-10 flex flex-wrap items-center gap-x-8 gap-y-4" style={{ animationDelay: '1050ms' }}>
          <Link to="/products" className="inline-flex items-center justify-center bg-white text-black text-sm uppercase tracking-[0.25em] px-10 py-4 transition-colors duration-300 hover:bg-accent">Shop now</Link>
          <a href="#ritual" className="group inline-flex items-center gap-3 text-sm uppercase tracking-[0.25em] py-4 text-white/90 hover:text-accent transition-colors">
            See how it works <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
          </a>
        </div>
      </div>

      {/* Bottom rail: scroll cue + tags */}
      <a href="#ritual" aria-label="Scroll down" className="hidden sm:flex absolute bottom-6 lg:bottom-8 left-6 lg:left-12 xl:left-20 items-center gap-4 text-[11px] uppercase tracking-[0.3em] text-white/60 hover:text-white transition-colors">
        <span className="block w-px h-10 bg-white/25 overflow-hidden"><span className="block w-full h-full bg-accent animate-scroll-line" /></span>
        Scroll
      </a>
      <p className="absolute bottom-6 lg:bottom-8 right-6 lg:right-12 xl:right-20 hidden md:block text-[11px] uppercase tracking-[0.3em] text-white/60">{TAGS.join(' · ')}</p>
    </section>
  )
}
