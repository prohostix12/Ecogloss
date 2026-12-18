import { Link, useLocation } from 'react-router-dom'
import FAQ from '../components/FAQ.jsx'
import { PageHeader } from '../components/ui.jsx'

// Placeholder copy until the client supplies final text.
const PAGES = {
  '/our-story': ['Company', 'Our story', ['EcoGloss began with a simple idea: professional-grade results should not cost the environment.', 'We pair carefully chosen plant-based surfactants with advanced foaming technology to give detailers and enthusiasts the wash they want.']],
  '/press': ['Company', 'Press & news', ['For media enquiries please contact our team and we will be happy to share product information and imagery.']],
  '/careers': ['Resources', 'Careers', ['We are always interested in meeting people who care about great products and a cleaner planet. Send us a note via the contact page.']],
  '/getting-started': ['Resources', 'Getting started', ['Rinse your vehicle, add about 30 ml of EcoGloss to a 10 L bucket, wash top to bottom, then rinse and dry with a microfibre towel.']],
  '/business': ['Resources', 'For business', ['Detailers, car washes and fleets: ask about professional-size packs and volume pricing.']],
  '/wholesale': ['Resources', 'Wholesale', ['Retail with EcoGloss. Get in touch for wholesale terms and trade pricing.']],
  '/distributors': ['Resources', 'Become a distributor', ['Interested in distributing EcoGloss in your region? Tell us about your business via the contact page.']],
  '/support': ['Support', 'How can we help?', ['Find quick answers below, or contact the team and we will get back to you within one business day.']],
  '/safety': ['Support', 'Safety information', ['Keep out of reach of children. Avoid contact with eyes; if contact occurs, rinse thoroughly with water. Do not ingest. Store in a cool, dry place.']],
  '/terms': ['Legal', 'Terms & conditions', ['Full legal text to be supplied by the business before launch.']],
  '/privacy': ['Legal', 'Privacy policy', ['We collect only the information needed to process your orders and operate your account. Full policy text to be supplied by the business before launch.']],
  '/accessibility': ['Legal', 'Accessibility', ['We aim to make EcoGloss usable by everyone. If you have difficulty using any part of the site, please contact us.']],
  '/warranty': ['Legal', 'Warranty information', ['If a product arrives damaged or faulty, contact us within 30 days and we will replace it or refund you.']],
}

export const INFO_PATHS = Object.keys(PAGES)

export default function InfoPage() {
  const { pathname } = useLocation()
  const [label, title, paras] = PAGES[pathname]
  return (
    <div>
      <PageHeader label={label} title={title} />
      <div className="page-x pb-20 lg:pb-28 max-w-3xl space-y-5">
        {paras.map((t) => <p key={t} className="text-sm lg:text-base text-gray-600 leading-relaxed">{t}</p>)}
        <Link to="/products" className="btn mt-6">Shop products</Link>
      </div>
      {pathname === '/support' && <FAQ />}
    </div>
  )
}

export function FaqPage() {
  return <div><PageHeader label="Support" title="Frequently asked questions" /><FAQ showAll={false} /></div>
}
