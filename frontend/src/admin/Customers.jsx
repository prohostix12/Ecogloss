import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import SearchField from '../components/SearchField.jsx'
import { api, money } from '../lib/api.js'
import { Badge, Page, Pager, Spinner, Table, fmtDate, useAdminList, useDebounced, useToast } from './ui.jsx'

export default function Customers() {
  const toast = useToast()
  const { user: me } = useAuth()
  const [q, setQ] = useState(''); const search = useDebounced(q)
  const [page, setPage] = useState(1)
  const { rows, count, loading, reload } = useAdminList('/admin/users/', { search, page })
  useEffect(() => { setPage(1) }, [search])

  const patch = async (u, body, ok) => { try { await api(`/admin/users/${u.id}/`, { method: 'PATCH', body }); toast(ok); reload() } catch (e) { toast(e.message, 'err') } }

  return (
    <Page title="Customers" action={<SearchField className="w-full sm:w-72" label="Search customers" placeholder="Name, email or mobile" value={q} onChange={setQ} />}>
      {loading && !rows.length ? <Spinner /> : (
        <>
          <Table head={['Customer', 'Mobile', 'Joined', 'Orders', 'Spent', 'Role', 'Status', '']} empty={!rows.length && 'No customers found.'}>
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">{[u.first_name, u.last_name].filter(Boolean).join(' ') || '—'}<p className="text-xs text-gray-500">{u.email}</p></td>
                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{u.phone || '—'}</td>
                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDate(u.date_joined)}</td>
                <td className="px-4 py-3">{u.orders_count}</td>
                <td className="px-4 py-3">{money(u.total_spent)}</td>
                <td className="px-4 py-3">{u.is_staff ? <Badge tone="new">Admin</Badge> : <span className="text-gray-500">Customer</span>}</td>
                <td className="px-4 py-3"><Badge tone={u.is_active ? 'on' : 'off'}>{u.is_active ? 'Active' : 'Suspended'}</Badge></td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {u.id !== me.id && (
                    <>
                      <button className="text-sm underline underline-offset-4 mr-4" onClick={() => patch(u, { is_active: !u.is_active }, u.is_active ? 'Account suspended' : 'Account reactivated')}>{u.is_active ? 'Suspend' : 'Reactivate'}</button>
                      <button className="text-sm underline underline-offset-4" onClick={() => patch(u, { is_staff: !u.is_staff }, u.is_staff ? 'Admin access removed' : 'Admin access granted')}>{u.is_staff ? 'Remove admin' : 'Make admin'}</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={page} count={count} onPage={setPage} />
          <p className="text-xs text-gray-500 mt-3">Suspended customers can't sign in. Only superusers can grant or remove admin access. You can't change your own access.</p>
        </>
      )}
    </Page>
  )
}
