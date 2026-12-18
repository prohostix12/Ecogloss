import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui.jsx'
import { freeShippingText, useSettings } from '../context/SettingsContext.jsx'
import { money } from '../lib/api.js'

// Placeholder policy until the client confirms it. The delivery times, the 48-hour window for damage and the refund
// times are typical for Indian online stores, not the client's own yet. Prices and contact details come from Admin → Settings.
const SECTIONS = [
  ['shipping', 'Shipping'],
  ['returns', 'Returns'],
  ['damaged', 'Damaged or wrong items'],
  ['refunds', 'Refunds'],
  ['cancellations', 'Cancellations'],
]

const H = ({ id, children }) => <h2 id={id} className="scroll-mt-24 text-2xl lg:text-3xl font-light tracking-tight mb-5">{children}</h2>
const List = ({ items }) => (
  <ul className="space-y-3">
    {items.map((t, i) => <li key={i} className="flex gap-3 text-sm lg:text-base text-gray-600 leading-relaxed"><span aria-hidden className="mt-2 w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" /><span>{t}</span></li>)}
  </ul>
)

export default function Shipping() {
  const settings = useSettings()
  const { flat_shipping, contact_email, contact_phone, business_hours } = settings
  const fee = money(flat_shipping)
  const free = freeShippingText(settings) // '' while the admin doesn't offer free shipping

  const SUMMARY = [
    ['Shipping', free ? `${fee} per order. ${free}` : `A flat ${fee} per order`],
    ['Delivery', 'Usually 3 to 7 business days'],
    ['Returns', 'Within 30 days, unopened'],
    ['Refunds', 'To your original payment method'],
  ]

  return (
    <div>
      <PageHeader label="Support" title="Shipping & returns">
        <p className="mt-4 text-base lg:text-lg text-gray-600 max-w-2xl">Everything you need to know about getting your EcoGloss order, and what to do if something isn't right.</p>
      </PageHeader>

      <div className="page-x pb-10">
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px p-px [&>*]:outline [&>*]:outline-1 [&>*]:outline-gray-200">
          {SUMMARY.map(([k, v]) => (
            <div key={k} className="bg-white p-5 lg:p-6">
              <dt className="label">{k}</dt>
              <dd className="mt-2 text-sm lg:text-base">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="page-x pb-20 lg:pb-28 grid lg:grid-cols-[220px_1fr] gap-10 lg:gap-16">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className="label mb-4">On this page</p>
            <ul className="space-y-2.5 text-sm">
              {SECTIONS.map(([id, t]) => <li key={id}><a href={`#${id}`} className="text-gray-600 hover:text-black">{t}</a></li>)}
            </ul>
          </div>
        </nav>

        <div className="max-w-3xl space-y-14">
          <section>
            <H id="shipping">Shipping</H>
            <List items={[
              <>We deliver across India. Enter your PIN code at checkout and we'll confirm straight away whether we deliver there.</>,
              <>Shipping is a flat <strong className="font-medium text-black">{fee}</strong> per order.{free && <> <strong className="font-medium text-black">{free}.</strong></>}</>,
              <>Orders are packed and dispatched within 1 to 2 business days. Orders placed on weekends or public holidays are dispatched on the next business day.</>,
              <>Most orders arrive within 3 to 7 business days of dispatch. Remote areas can take a few days longer.</>,
              <>You can pay online by UPI, card, net banking or wallet, or choose cash on delivery.</>,
              <>To see where your order is, sign in and open it under <Link to="/account" className="underline underline-offset-4 hover:text-accent-dark">My account</Link>. Its status changes to Shipped when it leaves us and Delivered when it arrives.</>,
            ]} />
          </section>

          <section>
            <H id="returns">Returns</H>
            <p className="text-sm lg:text-base text-gray-600 leading-relaxed mb-5">Not happy with your order? You can return unopened products within <strong className="font-medium text-black">30 days of delivery</strong> for a full refund.</p>
            <h3 className="text-base font-medium mb-3">What can be returned</h3>
            <List items={[
              'Products that are unopened, unused and still sealed, in their original packaging.',
              'Returns must be requested within 30 days of the delivery date.',
            ]} />
            <h3 className="text-base font-medium mt-8 mb-3">What can't be returned</h3>
            <List items={[
              'Opened or used products. Car-care liquids can\'t be resold once the seal is broken, for safety and quality reasons.',
              'Products damaged by misuse after delivery.',
            ]} />
            <h3 className="text-base font-medium mt-8 mb-3">How to return an item</h3>
            <ol className="space-y-3">
              {[
                <><Link to="/contact" className="underline underline-offset-4 hover:text-accent-dark">Contact us</Link> with your order number and the items you'd like to return.</>,
                'We\'ll confirm the return and send you the return address and instructions.',
                'Pack the items securely, in their original packaging, and send them back.',
                'Once the items reach us and pass a check, we\'ll process your refund.',
              ].map((t, i) => (
                <li key={i} className="flex gap-4 text-sm lg:text-base text-gray-600 leading-relaxed">
                  <span className="flex-shrink-0 w-7 h-7 rounded-full bg-white border border-gray-300 text-xs text-black flex items-center justify-center">{i + 1}</span>
                  <span className="pt-0.5">{t}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-sm text-gray-500">Return shipping is paid by you, unless the item arrived damaged, leaking or wrong.</p>
          </section>

          <section>
            <H id="damaged">Damaged or wrong items</H>
            <p className="text-sm lg:text-base text-gray-600 leading-relaxed mb-5">Liquids can occasionally be damaged in transit. If your order arrives damaged, leaking or with the wrong items, we'll put it right at no cost to you.</p>
            <List items={[
              <>Contact us within <strong className="font-medium text-black">48 hours of delivery</strong> with your order number.</>,
              'Include photos of the product and the packaging, so we can sort it out quickly.',
              'We\'ll send a replacement, or a full refund if you prefer. You won\'t need to pay any return shipping.',
            ]} />
          </section>

          <section>
            <H id="refunds">Refunds</H>
            <List items={[
              'Refunds are processed within 5 to 7 business days of the returned items reaching us and passing a check.',
              'Online payments are refunded to the same UPI, card, bank account or wallet you paid with. Your bank may take a few more days to show it.',
              'Cash on delivery orders are refunded by bank transfer or UPI. We\'ll ask for your details when we confirm the return.',
              'Shipping charges are refunded if the item arrived damaged, leaking or wrong.',
            ]} />
          </section>

          <section>
            <H id="cancellations">Cancellations</H>
            <List items={[
              'You can cancel your order at any time before it is shipped. Contact us as soon as possible with your order number.',
              'If you paid online, the full amount is refunded to your original payment method.',
              'Once an order has shipped, it can\'t be cancelled, but you can return it after delivery as described above.',
            ]} />
          </section>

          <section className="bg-white border border-gray-200 p-6 lg:p-8">
            <h2 className="text-xl lg:text-2xl font-light">Need help with an order?</h2>
            <p className="mt-2 text-sm lg:text-base text-gray-600">Our team is here {business_hours}. Have your order number ready.</p>
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm lg:text-base">
              <a href={`mailto:${contact_email}`} className="underline underline-offset-4 hover:text-accent-dark">{contact_email}</a>
              <a href={`tel:${contact_phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4 hover:text-accent-dark">{contact_phone}</a>
            </div>
            <Link to="/contact" className="btn mt-6">Contact us</Link>
          </section>
        </div>
      </div>
    </div>
  )
}
