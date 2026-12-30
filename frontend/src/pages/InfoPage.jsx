import { useLocation } from 'react-router-dom'
import FAQ from '../components/FAQ.jsx'
import RichText, { SmartLink } from '../components/RichText.jsx'
import { PageHeader } from '../components/ui.jsx'
import { useContent } from '../context/ContentContext.jsx'
import NotFound from './NotFound.jsx'

const tidy = (p) => `/${String(p || '').trim().replace(/^\/+|\/+$/g, '')}`.toLowerCase()

/** The admin's simple text page at this address (Admin → Website content → Other pages), if there is one. */
export function useInfoPage(pathname) {
  const { pages } = useContent('pages')
  return pages.find((p) => p.path && tidy(p.path) === tidy(pathname))
}

// Every address without a page of its own lands here: the admin's text page if there is one, else "page not found".
export default function InfoPage() {
  const { pathname } = useLocation()
  const page = useInfoPage(pathname)
  if (!page) return <NotFound />
  return (
    <div>
      <PageHeader label={page.label} title={page.title} />
      <div className="page-x pb-20 lg:pb-28 max-w-3xl">
        <RichText>{page.body}</RichText>
        {page.button_label && <SmartLink to={page.button_link || '/products'} className="btn mt-6">{page.button_label}</SmartLink>}
      </div>
      {page.show_faq && <FAQ />}
    </div>
  )
}

export function FaqPage() {
  const c = useContent('faq')
  return <div><PageHeader label={c.page_label} title={c.page_title} /><FAQ showAll={false} /></div>
}
