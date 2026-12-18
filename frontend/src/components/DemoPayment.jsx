import { useEffect, useRef } from 'react'
import { money } from '../lib/api.js'

// Stands in for Razorpay during development, until real keys are set. The server refuses it on a live site.
export default function DemoPayment({ amount, method, onDone }) {
  const dialog = useRef(null)
  useEffect(() => { const d = dialog.current; d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={dialog} aria-labelledby="demo-pay" onCancel={(e) => { e.preventDefault(); onDone(null) }} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-7 text-center backdrop:bg-black/60">
      <p className="inline-block rounded-full bg-amber-100 text-amber-900 text-xs font-medium px-3 py-1 mb-4">Test mode</p>
      <h2 id="demo-pay" className="text-lg font-medium">Pretend to pay {money(amount)} by {method}</h2>
      <p className="mt-2 text-sm text-gray-600">No money is taken. Once Razorpay is connected, its payment window opens here instead, on {method}.</p>
      <div className="mt-6 grid gap-2.5">
        <button type="button" className="h-12 rounded-lg bg-accent font-medium hover:bg-black hover:text-white transition-colors" onClick={() => onDone({ payment_id: `demo_${Date.now()}` })}>Payment succeeds</button>
        <button type="button" className="h-12 rounded-lg border border-gray-300 hover:border-black transition-colors" onClick={() => onDone(null)}>Customer cancels</button>
      </div>
    </dialog>
  )
}
