import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError, api } from '@/lib/api'
import { formatMoney } from '@/lib/utils'
import { useCart } from '@/store/cart'

const schema = z.object({
  email: z.email(),
  couponCode: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export function BasketDock() {
  const navigate = useNavigate()
  const { items, updateQuantity, removeItem, clear } = useCart()
  const [mode, setMode] = useState<'queue' | 'settle'>('queue')
  const [lookupEmail, setLookupEmail] = useState('')
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', couponCode: '' },
  })

  const customerQuery = useQuery({
    queryKey: ['customer', lookupEmail],
    queryFn: () => api.getCustomerByEmail(lookupEmail),
    enabled: lookupEmail.length > 3,
    retry: false,
  })

  const createMutation = useMutation({
    mutationFn: api.createOrder,
    onSuccess: (order) => {
      clear()
      setMode('queue')
      form.reset()
      navigate(`/orders/${order.id}`)
    },
  })

  return (
    <aside className="flex h-full min-h-[50vh] flex-col border-t border-line bg-rail lg:min-h-screen lg:border-t-0 lg:border-l">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan">dock</p>
          <p className="text-sm font-semibold">
            {mode === 'queue' ? 'Live basket' : 'Settle pane'}
          </p>
        </div>
        <div className="flex gap-1 font-mono text-[10px] uppercase">
          <button
            className={mode === 'queue' ? 'text-cyan' : 'text-mute'}
            onClick={() => setMode('queue')}
            type="button"
          >
            queue
          </button>
          <span className="text-mute">/</span>
          <button
            className={mode === 'settle' ? 'text-cyan' : 'text-mute'}
            onClick={() => setMode('settle')}
            type="button"
            disabled={items.length === 0}
          >
            settle
          </button>
        </div>
      </div>

      {mode === 'queue' ? (
        <div className="flex flex-1 flex-col gap-3 overflow-auto p-4">
          {items.length === 0 ? (
            <p className="font-mono text-xs text-mute">
              Queue SKUs from the stock pane. Basket stays pinned here.
            </p>
          ) : (
            items.map((item) => (
              <div key={item.productId} className="border border-line bg-panel/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-tight">{item.name}</p>
                  <button
                    type="button"
                    className="font-mono text-[10px] uppercase text-bad"
                    onClick={() => removeItem(item.productId)}
                  >
                    x
                  </button>
                </div>
                <p className="mt-1 font-mono text-[10px] text-mute">
                  {item.gbpMinor != null ? formatMoney(item.gbpMinor, 'GBP') : 'n/a'} / unit
                </p>
                <input
                  type="number"
                  min={1}
                  className="mt-2 h-9 w-full border border-line bg-panel px-2 font-mono text-sm outline-none focus:border-cyan"
                  value={item.quantity}
                  onChange={(e) =>
                    updateQuantity(item.productId, Number(e.target.value) || 1)
                  }
                />
              </div>
            ))
          )}
          <div className="mt-auto space-y-2 pt-2">
            {items.length > 0 ? (
              <>
                <button
                  type="button"
                  className="w-full border border-cyan bg-cyan py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-rail"
                  onClick={() => setMode('settle')}
                >
                  open settle →
                </button>
                <button
                  type="button"
                  className="w-full py-2 font-mono text-[10px] uppercase tracking-wider text-mute underline"
                  onClick={clear}
                >
                  wipe queue
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <form
          className="flex flex-1 flex-col gap-3 overflow-auto p-4"
          onSubmit={form.handleSubmit((values) =>
            createMutation.mutate({
              email: values.email,
              couponCode: values.couponCode?.trim() || undefined,
              items: items.map((i) => ({
                productId: i.productId,
                quantity: i.quantity,
              })),
            }),
          )}
        >
          <p className="font-mono text-[10px] text-mute">
            {items.length} line(s) · tax applied on commit
          </p>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-mute">
              email
            </span>
            <div className="flex gap-1">
              <input
                className="h-10 w-full border border-line bg-panel px-2 font-mono text-xs outline-none focus:border-cyan"
                {...form.register('email')}
                placeholder="nora@rivermark-shop.local"
              />
              <button
                type="button"
                className="border border-line px-2 font-mono text-[10px] uppercase text-mute"
                onClick={() => setLookupEmail(form.getValues('email').trim())}
              >
                id
              </button>
            </div>
          </label>
          {customerQuery.data ? (
            <p className="font-mono text-[10px] text-ok">
              {customerQuery.data.name} · {customerQuery.data.deliveryCountry}/
              {customerQuery.data.orderCurrency}
            </p>
          ) : null}
          {customerQuery.isError ? (
            <p className="font-mono text-[10px] text-bad">
              {customerQuery.error instanceof ApiError
                ? customerQuery.error.message
                : 'lookup failed'}
            </p>
          ) : null}
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-mute">
              coupon
            </span>
            <input
              className="h-10 w-full border border-line bg-panel px-2 font-mono text-xs outline-none focus:border-cyan"
              {...form.register('couponCode')}
              placeholder="RM12"
            />
          </label>
          {customerQuery.data ? (
            <div className="flex flex-wrap gap-1">
              {customerQuery.data.discountCoupons
                .filter((c) => !c.expired && !c.consumed)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="border border-line px-2 py-1 font-mono text-[9px] uppercase text-mute"
                    onClick={() => form.setValue('couponCode', c.code)}
                  >
                    {c.code}
                  </button>
                ))}
            </div>
          ) : null}
          {createMutation.isError ? (
            <p className="font-mono text-[10px] text-bad">
              {createMutation.error instanceof ApiError
                ? createMutation.error.message
                : 'failed'}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={createMutation.isPending || items.length === 0}
            className="mt-auto border border-cyan bg-cyan py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-rail disabled:opacity-40"
          >
            {createMutation.isPending ? 'committing…' : 'commit ticket'}
          </button>
          <button
            type="button"
            className="font-mono text-[10px] uppercase text-mute underline"
            onClick={() => setMode('queue')}
          >
            ← back to queue
          </button>
        </form>
      )}
    </aside>
  )
}
