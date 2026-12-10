import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { formatMoney } from '@/lib/utils'

export function OrdersPage() {
  const query = useQuery({ queryKey: ['orders'], queryFn: api.getOrders })

  if (query.isLoading) {
    return <p className="font-mono text-sm text-mute">Loading ledger…</p>
  }
  if (query.isError) {
    return (
      <p className="font-mono text-sm text-bad">
        {query.error instanceof Error ? query.error.message : 'Failed'}
      </p>
    )
  }

  const orders = query.data ?? []

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cyan">history</p>
        <h1 className="mt-1 text-4xl font-extrabold">Order ledger</h1>
      </header>

      {orders.length === 0 ? (
        <p className="text-mute">No rows yet.</p>
      ) : (
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[680px] text-left">
            <thead className="bg-rail font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
              <tr>
                <th className="border-b border-line px-4 py-3">id</th>
                <th className="border-b border-line px-4 py-3">customer</th>
                <th className="border-b border-line px-4 py-3">state</th>
                <th className="border-b border-line px-4 py-3">pay</th>
                <th className="border-b border-line px-4 py-3">total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line hover:bg-rail/50">
                  <td className="px-4 py-3">
                    <Link to={`/orders/${order.id}`} className="font-mono text-xs text-cyan">
                      {order.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {order.customerName}
                    <div className="font-mono text-[10px] text-mute">
                      {new Date(order.createdAt).toLocaleString()}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs uppercase">{order.status}</td>
                  <td className="px-4 py-3 font-mono text-xs uppercase">
                    {order.paymentStatus}
                  </td>
                  <td className="px-4 py-3 font-mono text-sm">
                    {formatMoney(order.payableMinor, order.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
