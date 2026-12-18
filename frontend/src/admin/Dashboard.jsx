import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money } from '../lib/api.js'
import { Badge, Card, Page, Spinner, fmtDate } from './ui.jsx'

function Stat({ label, value, to, accent }) {
  const body = (
    <Card className={`p-5 h-full transition-colors ${to ? 'hover:border-black' : ''}`}>
      <p className="text-[11px] uppercase tracking-wider text-gray-500 mb-3">{label}</p>
      <p className={`text-2xl lg:text-3xl font-light ${accent ? 'text-accent-dark' : ''}`}>{value}</p>
    </Card>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

function RevenueChart({ series }) {
  const max = Math.max(1, ...series.map((d) => Number(d.revenue)))
  return (
    <div className="flex items-end gap-1.5 sm:gap-2 h-44">
      {series.map((d) => {
        const h = (Number(d.revenue) / max) * 100
        return (
          <div key={d.date} className="group flex-1 flex flex-col items-center justify-end h-full" title={`${fmtDate(d.date)} · ${money(d.revenue)} · ${d.orders} order(s)`}>
            <div className="w-full bg-accent/70 group-hover:bg-accent transition-all" style={{ height: `${Math.max(h, d.revenue > 0 ? 3 : 1)}%`, opacity: d.revenue > 0 ? 1 : 0.35 }} />
            <span className="mt-2 text-[10px] text-gray-400">{new Date(d.date).getDate()}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function Dashboard() {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api('/admin/stats/').then(setS).catch((e) => setErr(e.message)) }, [])
  if (err) return <p className="text-red-600">{err}</p>
  if (!s) return <Spinner />

  return (
    <Page title="Dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4 mb-6">
        <Stat label="Total revenue" value={money(s.revenue)} accent />
        <Stat label="Last 30 days" value={money(s.revenue_30d)} />
        <Stat label="Orders" value={s.orders} to="/admin/orders" />
        <Stat label="Customers" value={s.customers} to="/admin/customers" />
        <Stat label="Products" value={s.products} to="/admin/products" />
        <Stat label="Unread messages" value={s.unread_messages} to="/admin/messages" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-6"><p className="text-sm">Revenue · last 14 days</p><p className="text-xs text-gray-500">cancelled orders excluded</p></div>
          <RevenueChart series={s.series} />
        </Card>
        <Card className="p-5">
          <p className="text-sm mb-4">Orders by status</p>
          <ul className="space-y-3">
            {Object.entries(s.orders_by_status).map(([k, v]) => (
              <li key={k}><Link to={`/admin/orders?status=${k}`} className="flex items-center justify-between hover:opacity-70"><Badge tone={k}>{k}</Badge><span className="text-sm">{v}</span></Link></li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 overflow-x-auto">
          <div className="flex items-center justify-between p-5 pb-3"><p className="text-sm">Recent orders</p><Link to="/admin/orders" className="text-xs underline underline-offset-4">View all</Link></div>
          {s.recent_orders.length === 0 ? <p className="p-5 pt-2 text-sm text-gray-500">No orders yet.</p> : (
            <table className="w-full text-sm"><tbody className="divide-y divide-gray-100">
              {s.recent_orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50"><td className="px-5 py-3"><Link to={`/admin/orders?open=${o.id}`} className="underline underline-offset-4">#{o.id}</Link></td><td className="px-2 py-3">{o.full_name}</td><td className="px-2 py-3 text-gray-500 hidden sm:table-cell">{fmtDate(o.created_at)}</td><td className="px-2 py-3"><Badge tone={o.status}>{o.status}</Badge></td><td className="px-5 py-3 text-right">{money(o.total)}</td></tr>
              ))}
            </tbody></table>
          )}
        </Card>
        <Card className="p-5">
          <p className="text-sm mb-4">Low stock <span className="text-gray-400">(≤ {s.low_stock_threshold})</span></p>
          {s.low_stock.length === 0 ? <p className="text-sm text-gray-500">All products are well stocked.</p> : (
            <ul className="space-y-3">{s.low_stock.map((p) => <li key={p.id} className="flex items-center justify-between text-sm"><Link to="/admin/products" className="hover:underline truncate pr-3">{p.name}</Link><Badge tone="warn">{p.stock} left</Badge></li>)}</ul>
          )}
        </Card>
      </div>
    </Page>
  )
}
