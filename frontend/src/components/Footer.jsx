import { Link } from 'react-router-dom'
import { useSettings } from '../context/SettingsContext.jsx'
import { money } from '../lib/api.js'
import useFetch from '../lib/useFetch.js'

const COLUMNS = [
  { title: 'Company', links: [['Products', '/products'], ['Our Story', '/our-story'], ['About Us', '/about']] },
  { title: 'Resources', links: [['Careers', '/careers'], ['Getting Started', '/getting-started'], ['For Business', '/business'], ['Wholesale', '/wholesale'], ['Become a Distributor', '/distributors']] },
  { title: 'Support', links: [['FAQs', '/faq'], ['Safety Information', '/safety'], ['Shipping & Returns', '/shipping'], ['Contact Us', '/contact']] },
  { title: 'Disclaimers', links: [['Terms & Conditions', '/terms'], ['Privacy Policy', '/privacy'], ['Accessibility', '/accessibility'], ['Warranty Information', '/warranty']] },
]

const linkCls = 'text-xs sm:text-sm text-white/80 hover:text-accent transition-colors'
const headCls = 'text-[10px] uppercase tracking-[0.2em] text-white/40 mb-3 md:mb-4'

function FeaturedCard() {
  const { data } = useFetch('/products/?is_featured=true')
  const p = data?.results?.[0]
  if (!p) return null
  return (
    <Link to={`/products/${p.slug}`} className="group flex gap-4 w-full max-w-md bg-white/[0.07] hover:bg-white/[0.11] border border-white/10 p-3 transition-colors">
      <img src={p.image} alt="" loading="lazy" className="w-16 h-16 sm:w-20 sm:h-20 object-cover bg-white flex-shrink-0" />
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.15em]">{p.name}</p>
          <span className="w-6 h-6 rounded-full bg-white text-black text-xs flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:rotate-45 group-hover:bg-accent">↗</span>
        </div>
        <p className="text-[11px] text-white/50 leading-relaxed mt-2 line-clamp-2">{p.tagline}</p>
        <p className="text-xs mt-auto self-end">{money(p.price)}</p>
      </div>
    </Link>
  )
}

export default function Footer() {
  const { contact_email: email, contact_phone: phone } = useSettings()
  return (
    <footer className="relative bg-black text-white overflow-hidden">
      <div className="page-x pt-10 md:pt-12 lg:pt-14">
        {/* Brand + featured product */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 lg:gap-10">
          <div>
            <Link to="/" aria-label="EcoGloss home" className="inline-block bg-white px-3 py-2"><img src="/logo.png" alt="EcoGloss" className="h-5 lg:h-6 w-auto" /></Link>
            <p className="mt-3 text-sm text-white/60 leading-relaxed max-w-sm">Premium, pH-balanced, eco-friendly car care. Bring back that showroom glow with every wash.</p>
          </div>
          <FeaturedCard />
        </div>

        {/* Links + contact */}
        <div className="mt-8 md:mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-7 md:gap-8 lg:gap-12">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h3 className={headCls}>{c.title}</h3>
              <ul className="space-y-2">
                {c.links.map(([label, to]) => <li key={to}><Link to={to} className={linkCls}>{label}</Link></li>)}
              </ul>
            </div>
          ))}
          <div className="col-span-2 md:col-span-1">
            <h3 className={headCls}>Email</h3>
            <a href={`mailto:${email}`} className={linkCls}>{email}</a>
            <h3 className={`${headCls} mt-5`}>Phone</h3>
            <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className={linkCls}>{phone}</a>
          </div>
        </div>
      </div>

      {/* Oversized wordmark: fitted to the content width, cropped at the bottom, legal row overlaid */}
      <div className="relative mt-6 md:mt-8">
        <div className="page-x" aria-hidden>
          <svg viewBox="0 0 1000 118" className="block w-full select-none pointer-events-none" role="presentation">
            <text x="0" y="140" textLength="1000" lengthAdjust="spacing" fontSize="190" fontWeight="500"
              fill="rgba(255,255,255,0.075)" style={{ fontFamily: '"Inter Variable", Inter, sans-serif' }}>ECOGLOSS</text>
          </svg>
        </div>
        <div className="absolute inset-x-0 bottom-0 page-x pb-3 md:pb-4 flex flex-wrap items-center justify-between gap-3 text-[11px] text-white/50">
          <p>© {new Date().getFullYear()} EcoGloss. All rights reserved.</p>
          <p className="flex gap-6">
            <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Terms of Use</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
