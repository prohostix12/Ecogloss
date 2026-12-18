// Opens Razorpay's own payment window. Card and UPI details go straight to Razorpay and never touch this site.
const SRC = 'https://checkout.razorpay.com/v1/checkout.js'
let loading

const load = () => (loading ??= new Promise((ok, fail) => {
  if (window.Razorpay) return ok()
  const s = document.createElement('script')
  s.src = SRC
  s.onload = () => ok()
  s.onerror = () => { loading = undefined; s.remove(); fail(new Error("The payment window couldn't load. Check your connection and try again.")) }
  document.head.append(s)
}))

/**
 * `method` (upi, card, netbanking or wallet) is the page Razorpay opens on; customers can still switch there.
 * Resolves to { payment_id, signature }, or null if the customer closed the window without paying.
 */
export async function payWithRazorpay(payment, order, method) {
  await load()
  return new Promise((done) => {
    new window.Razorpay({
      key: payment.key,
      order_id: payment.ref,
      amount: payment.amount,
      currency: 'INR',
      name: 'EcoGloss',
      description: `Order #${order.id}`,
      prefill: { name: order.full_name, email: order.email, contact: order.phone, method },
      theme: { color: '#6f9f35' },
      handler: (r) => done({ payment_id: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => done(null), confirm_close: true },
    }).open()
  })
}
