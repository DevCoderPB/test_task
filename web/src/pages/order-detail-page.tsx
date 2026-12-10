import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { ApiError, api } from '@/lib/api'
import { formatMoney } from '@/lib/utils'

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()

  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.getOrder(id),
    enabled: !!id,
    refetchInterval: (q) =>
      q.state.data?.status === 'awaiting_payment' &&
      q.state.data.paymentStatus === 'pending'
        ? 5000
        : false,
  })

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['order', id] })
    await queryClient.invalidateQueries({ queryKey: ['orders'] })
  }

  const payMutation = useMutation({
    mutationFn: (outcome: 'success' | 'failure') => api.simulatePayment(id, outcome),
    onSuccess: invalidate,
  })
  const refundMutation = useMutation({
    mutationFn: () => api.refundOrder(id),
    onSuccess: invalidate,
  })

  if (orderQuery.isLoading) {
    return <p className="font-mono text-sm text-mute">Fetching ticket…</p>
  }
  if (orderQuery.isError || !orderQuery.data) {
    return (
      <p className="font-mono text-sm text-bad">
        {orderQuery.error instanceof Error ? orderQuery.error.message : 'Not found'}
      </p>
    )
  }

  const order = orderQuery.data
  const attempts = order.paymentAttempts ?? []
  const failedCount = attempts.filter((a) => a.outcome === 'failure').length
  const actionError =
    (payMutation.error instanceof ApiError && payMutation.error.message) ||
    (refundMutation.error instanceof ApiError && refundMutation.error.message) ||
    null

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cyan">ticket</p>
          <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Order inspect</h1>
          <p className="mt-2 font-mono text-xs text-mute">{order.id}</p>
        </div>
        <Link
          to="/orders"
          className="border border-line px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-mute hover:border-cyan hover:text-cyan"
        >
          ← ledger
        </Link>
      </header>

      <section className="grid gap-3 border border-line bg-rail/40 p-4 sm:grid-cols-3">
        <div>
          <p className="font-mono text-[10px] uppercase text-mute">order</p>
          <p className="font-mono text-sm uppercase text-cyan">{order.status}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase text-mute">payment</p>
          <p className="font-mono text-sm uppercase">{order.paymentStatus}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase text-mute">locale</p>
          <p className="font-mono text-sm">
            {order.deliveryCountry}/{order.currency}
          </p>
        </div>
        <div className="sm:col-span-3">
          <p className="text-sm">
            {order.customerName} ·{' '}
            <span className="font-mono text-mute">{order.customerEmail}</span>
          </p>
          <p className="mt-1 font-mono text-xs text-mute">
            expires {new Date(order.expiresAt).toLocaleString()}
            {failedCount > 0 ? ` · failed attempts ${failedCount}` : ''}
          </p>
        </div>
      </section>

      <section className="border border-line">
        <div className="border-b border-line bg-rail px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
          lines
        </div>
        <ul className="divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
              <span>
                {item.productName} × {item.quantity}
              </span>
              <span className="font-mono">
                {formatMoney(item.lineGrossMinor, order.currency)}
              </span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-line bg-rail/30 px-4 py-3 font-mono text-sm">
          <div className="flex justify-between text-mute">
            <span>discount</span>
            <span>-{formatMoney(order.discountTotalMinor, order.currency)}</span>
          </div>
          <div className="flex justify-between text-mute">
            <span>vat {(order.vatRateBps / 100).toFixed(2)}%</span>
            <span>{formatMoney(order.taxTotalMinor, order.currency)}</span>
          </div>
          <div className="flex justify-between text-base font-semibold text-cyan">
            <span>payable</span>
            <span>{formatMoney(order.payableMinor, order.currency)}</span>
          </div>
        </div>
      </section>

      <section className="border border-line">
        <div className="border-b border-line bg-rail px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
          payment attempts
        </div>
        {attempts.length === 0 ? (
          <p className="px-4 py-3 font-mono text-xs text-mute">none yet</p>
        ) : (
          <ul className="divide-y divide-line">
            {attempts.map((attempt, index) => (
              <li
                key={attempt.id}
                className="flex items-center justify-between px-4 py-2 font-mono text-xs"
              >
                <span>
                  #{index + 1}{' '}
                  <span
                    className={
                      attempt.outcome === 'failure' ? 'text-bad' : 'text-ok'
                    }
                  >
                    {attempt.outcome}
                  </span>
                </span>
                <span className="text-mute">
                  {new Date(attempt.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 border border-line p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">controls</p>
        <div className="flex flex-wrap gap-2">
          {order.availableActions.includes('simulate_payment_success') ? (
            <button
              className="h-10 border border-cyan bg-cyan px-4 font-mono text-[11px] uppercase tracking-wider text-rail disabled:opacity-50"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate('success')}
            >
              mark paid
            </button>
          ) : null}
          {order.availableActions.includes('simulate_payment_failure') ? (
            <button
              className="h-10 border border-bad/60 px-4 font-mono text-[11px] uppercase tracking-wider text-bad disabled:opacity-50"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate('failure')}
            >
              force decline
            </button>
          ) : null}
          {order.availableActions.includes('request_refund') ? (
            <button
              className="h-10 border border-warn/50 px-4 font-mono text-[11px] uppercase tracking-wider text-warn disabled:opacity-50"
              disabled={refundMutation.isPending}
              onClick={() => refundMutation.mutate()}
            >
              full refund
            </button>
          ) : null}
        </div>
        {actionError ? (
          <p className="font-mono text-xs text-bad">{actionError}</p>
        ) : null}
        {payMutation.isSuccess && payMutation.variables === 'success' ? (
          <p className="font-mono text-xs text-ok">
            paid — confirmation email queued off-request
          </p>
        ) : null}
        {payMutation.isSuccess && payMutation.variables === 'failure' ? (
          <p className="font-mono text-xs text-bad">
            decline recorded — ticket still awaiting payment
          </p>
        ) : null}
        {refundMutation.isSuccess ? (
          <p className="font-mono text-xs text-ok">refund committed</p>
        ) : null}
      </section>
    </div>
  )
}
