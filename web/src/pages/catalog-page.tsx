import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatMoney } from '@/lib/utils'
import { useCart } from '@/store/cart'

export function CatalogPage() {
  const addItem = useCart((s) => s.addItem)
  const query = useQuery({ queryKey: ['products'], queryFn: api.getProducts })

  if (query.isLoading) {
    return <p className="font-mono text-sm text-mute">Scanning stock…</p>
  }
  if (query.isError) {
    return (
      <p className="border border-bad/40 bg-bad/10 px-4 py-3 font-mono text-sm text-bad">
        {query.error instanceof Error ? query.error.message : 'Load failed'}
      </p>
    )
  }

  const products = query.data ?? []

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cyan">inventory</p>
          <h1 className="mt-1 text-4xl font-extrabold tracking-tight">Stock ledger</h1>
        </div>
        <p className="font-mono text-xs text-mute">{products.length} SKUs online</p>
      </header>

      <div className="overflow-x-auto border border-line">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead className="bg-rail font-mono text-[10px] uppercase tracking-[0.2em] text-mute">
            <tr>
              <th className="border-b border-line px-4 py-3">SKU / name</th>
              <th className="border-b border-line px-4 py-3">class</th>
              <th className="border-b border-line px-4 py-3">GBP</th>
              <th className="border-b border-line px-4 py-3">EUR</th>
              <th className="border-b border-line px-4 py-3">qty</th>
              <th className="border-b border-line px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const blocked =
                product.inStock <= 0 && !product.allowSellingWhenOutOfStock
              return (
                <tr key={product.id} className="border-b border-line/80 hover:bg-rail/60">
                  <td className="px-4 py-4">
                    <div className="font-semibold">{product.name}</div>
                    <div className="mt-1 max-w-md text-sm text-mute">
                      {product.shortDescription}
                    </div>
                  </td>
                  <td className="px-4 py-4 font-mono text-xs uppercase text-mute">
                    {product.category ?? '—'}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm">
                    {product.priceList.gbpMinor != null
                      ? formatMoney(product.priceList.gbpMinor, 'GBP')
                      : '—'}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm">
                    {product.priceList.eurMinor != null
                      ? formatMoney(product.priceList.eurMinor, 'EUR')
                      : '—'}
                  </td>
                  <td className="px-4 py-4 font-mono text-sm">
                    {product.inStock}
                    {product.allowSellingWhenOutOfStock ? (
                      <span className="ml-2 text-warn">oversell</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <button
                      className="border border-cyan/50 bg-cyan-dim px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-cyan disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={blocked}
                      onClick={() =>
                        addItem({
                          productId: product.id,
                          name: product.name,
                          gbpMinor: product.priceList.gbpMinor,
                          eurMinor: product.priceList.eurMinor,
                        })
                      }
                    >
                      {blocked ? 'blocked' : '+ dock'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
