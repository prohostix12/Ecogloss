import RichText, { SmartLink } from '../components/RichText.jsx'
import { PageHeader } from '../components/ui.jsx'
import { useContent, useFill } from '../context/ContentContext.jsx'
import { useSettings } from '../context/SettingsContext.jsx'

// The words come from Admin → Website content → Shipping & returns page. Prices and contact details come from
// Admin → Settings, through the {fee}, {free_shipping} and {hours} placeholders.

// Heading → an address for the "On this page" links: "Damaged or wrong items" → damaged-or-wrong-items
const anchor = (t, i) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${i + 1}`

export default function Shipping() {
  const { contact_email, contact_phone } = useSettings()
  const c = useContent('shipping')
  const fill = useFill()
  const seen = new Set()
  const sections = c.sections.filter((s) => s.title || s.body).map((s, i) => {
    let id = anchor(s.title, i)
    if (seen.has(id)) id += `-${i + 1}` // two sections with the same heading
    seen.add(id)
    return { ...s, id }
  })

  return (
    <div>
      <PageHeader label={c.label} title={c.title}>
        {c.intro && <p className="mt-4 text-base lg:text-lg text-gray-600 max-w-2xl whitespace-pre-line">{c.intro}</p>}
      </PageHeader>

      {c.summary.length > 0 && (
        <div className="page-x pb-10">
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
            {c.summary.map((s, i) => (
              <div key={i} className="bg-white p-5 lg:p-6">
                <dt className="label">{s.title}</dt>
                <dd className="mt-2 text-sm lg:text-base">{fill(s.text)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="page-x pb-20 lg:pb-28 grid lg:grid-cols-[220px_1fr] gap-10 lg:gap-16">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            {c.contents_label && <p className="label mb-4">{c.contents_label}</p>}
            <ul className="space-y-2.5 text-sm">
              {sections.filter((s) => s.title).map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-gray-600 hover:text-black">{s.title}</a></li>)}
            </ul>
          </div>
        </nav>

        <div className="max-w-3xl space-y-14">
          {sections.map((s) => (
            <section key={s.id}>
              {s.title && <h2 id={s.id} className="scroll-mt-24 text-2xl lg:text-3xl font-light tracking-tight mb-5">{s.title}</h2>}
              <RichText>{s.body}</RichText>
            </section>
          ))}

          {(c.help_title || c.help_text) && (
            <section className="bg-white border border-gray-200 p-6 lg:p-8">
              <h2 className="text-xl lg:text-2xl font-light">{c.help_title}</h2>
              {c.help_text && <p className="mt-2 text-sm lg:text-base text-gray-600">{fill(c.help_text)}</p>}
              <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm lg:text-base">
                <a href={`mailto:${contact_email}`} className="underline underline-offset-4 hover:text-accent-dark">{contact_email}</a>
                <a href={`tel:${contact_phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4 hover:text-accent-dark">{contact_phone}</a>
              </div>
              {c.help_button && <SmartLink to="/contact" className="btn mt-6">{c.help_button}</SmartLink>}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
