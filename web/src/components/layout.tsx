import { Link, NavLink, Outlet } from 'react-router-dom'
import { BasketDock } from '@/components/basket-dock'
import { useCart } from '@/store/cart'

const navClass = ({ isActive }: { isActive: boolean }) =>
  [
    'block border-l-2 px-4 py-3 font-mono text-xs uppercase tracking-[0.18em] transition-colors',
    isActive
      ? 'border-cyan bg-cyan-dim/40 text-cyan'
      : 'border-transparent text-mute hover:border-line hover:bg-panel hover:text-ink',
  ].join(' ')

export function Layout() {
  const count = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0))

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_minmax(0,1fr)_300px]">
      <aside className="border-b border-line bg-rail lg:border-b-0 lg:border-r">
        <div className="border-b border-line px-4 py-5">
          <Link to="/" className="text-xl font-extrabold tracking-tight">
            RIVERMARK
          </Link>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-mute">
            desk · {count} queued
          </p>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-2 lg:block lg:space-y-1 lg:p-2">
          <NavLink to="/" end className={navClass}>
            Stock
          </NavLink>
          <NavLink to="/orders" className={navClass}>
            Ledger
          </NavLink>
        </nav>
        <p className="hidden px-4 pb-4 font-mono text-[9px] leading-relaxed text-mute lg:block">
          Basket + settle live in the right dock — no separate cart/checkout screens.
        </p>
      </aside>

      <main className="min-w-0 bg-panel/60 px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <BasketDock />
    </div>
  )
}
