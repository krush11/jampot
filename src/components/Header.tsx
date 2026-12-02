import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PackageSearch, ShoppingBag, Shirt } from 'lucide-react';
import JampotMark from '@/components/JampotMark';
import CustomerAccount from '@/components/CustomerAccount';
import ThemeToggle from '@/components/ThemeToggle';

interface HeaderProps {
  /** Café open state; omit on pages where opening hours don't apply (e.g. merch). */
  isOpen?: boolean;
  dineInOnly?: boolean;
  /** Cart button is hidden when no handler is given. */
  onOpenCart?: () => void;
  cartCount?: number;
  active?: 'menu' | 'merch' | 'track';
}

const navLinkClass = (current: boolean) =>
  `hidden rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-muted md:block ${
    current ? 'bg-muted text-foreground' : 'text-foreground'
  }`;

const Header: React.FC<HeaderProps> = ({ isOpen, dineInOnly, onOpenCart, cartCount = 0, active = 'menu' }) => {
  const { pathname } = useLocation();
  const onHome = pathname === '/';

  const showStatus = isOpen !== undefined;
  const statusLabel = isOpen ? 'Open' : dineInOnly ? 'Dine-in' : 'Closed';
  const statusColor = isOpen ? 'bg-emerald-500' : dineInOnly ? 'bg-amber-500' : 'bg-red-500';

  const brand = (
    <>
      <span className="relative">
        <JampotMark size={30} />
        {/* The text status pill is hidden on narrow screens, so show it as a dot on the logo. */}
        {showStatus && (
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background md:hidden ${statusColor}`}
            role="img"
            aria-label={statusLabel}
          />
        )}
      </span>
      <span className="flex flex-col items-start leading-none">
        <span className="whitespace-nowrap font-display text-[16px] font-bold tracking-tight sm:text-[22px]">Café Jampot</span>
        <span className="mt-1 text-[10px] uppercase tracking-[0.34em] text-muted-foreground">Est. 2022</span>
      </span>
    </>
  );
  const brandClass = 'flex min-h-10 shrink-0 items-center gap-2 text-foreground sm:gap-2.5';

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:gap-5 sm:px-5" aria-label="Main">
        {onHome ? (
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className={brandClass}
            aria-label="Café Jampot home"
          >
            {brand}
          </button>
        ) : (
          <Link to="/" className={brandClass} aria-label="Café Jampot home">
            {brand}
          </Link>
        )}

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
          {onHome ? (
            <button
              onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
              className={navLinkClass(active === 'menu')}
            >
              Menu
            </button>
          ) : (
            <Link to="/#menu" className={navLinkClass(false)}>
              Menu
            </Link>
          )}

          <Link to="/merch" className={navLinkClass(active === 'merch')} aria-current={active === 'merch' ? 'page' : undefined}>
            Merch
          </Link>

          <Link to="/track" className={navLinkClass(active === 'track')} aria-current={active === 'track' ? 'page' : undefined}>
            Track order
          </Link>

          <div className="mx-1.5 hidden h-5 w-px bg-border md:block" />

          {showStatus && (
            <span className="hidden items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground md:flex">
              <span className={`h-2 w-2 rounded-full ${statusColor} ${isOpen ? 'animate-pulse' : ''}`} />
              {statusLabel}
            </span>
          )}

          {/* Narrow screens have no room for text links, so Merch and Track order are icons there. */}
          <Link
            to="/merch"
            aria-label="Merch"
            aria-current={active === 'merch' ? 'page' : undefined}
            className={`grid h-10 w-8 place-items-center rounded-xl border text-foreground transition-colors hover:bg-muted md:hidden ${
              active === 'merch' ? 'border-primary bg-primary/10 text-primary' : 'border-border'
            }`}
          >
            <Shirt className="h-4 w-4" />
          </Link>

          <Link
            to="/track"
            aria-label="Track order"
            aria-current={active === 'track' ? 'page' : undefined}
            className={`grid h-10 w-8 place-items-center rounded-xl border text-foreground transition-colors hover:bg-muted md:hidden ${
              active === 'track' ? 'border-primary bg-primary/10 text-primary' : 'border-border'
            }`}
          >
            <PackageSearch className="h-4 w-4" />
          </Link>

          <ThemeToggle />
          <CustomerAccount />

          {onOpenCart && (
            <button
              onClick={onOpenCart}
              aria-label={cartCount > 0 ? `Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Open cart'}
              className="relative flex h-10 items-center gap-2 rounded-xl bg-primary px-3 text-sm sm:px-4 font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.97]"
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full sm:static bg-[hsl(var(--jampot-yellow))] px-1.5 text-[11px] font-bold text-[hsl(var(--brand))]">
                  {cartCount}
                </span>
              )}
            </button>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Header;
