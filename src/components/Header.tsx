import React from 'react';
import { ShoppingBag } from 'lucide-react';
import JampotMark from '@/components/JampotMark';
import CustomerAccount from '@/components/CustomerAccount';
import ThemeToggle from '@/components/ThemeToggle';
import { useCart } from '@/context/CartContext';

interface HeaderProps {
  isOpen: boolean;
  dineInOnly?: boolean;
  onOpenCart?: () => void;
}

const Header: React.FC<HeaderProps> = ({ isOpen, dineInOnly, onOpenCart }) => {
  const { totalItems } = useCart();

  const statusLabel = isOpen ? 'Open' : dineInOnly ? 'Dine-in' : 'Closed';
  const statusColor = isOpen ? 'bg-emerald-500' : dineInOnly ? 'bg-amber-500' : 'bg-red-500';

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center gap-5 px-5">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-2.5 text-foreground"
          aria-label="Café Jampot home"
        >
          <JampotMark size={30} />
          <span className="flex flex-col items-start leading-none">
            <span className="font-display text-[22px] font-bold tracking-tight">Café Jampot</span>
            <span className="mt-1 text-[9px] uppercase tracking-[0.34em] text-muted-foreground">Est. 2022</span>
          </span>
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
            className="hidden rounded-lg px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:block"
          >
            Menu
          </button>

          <div className="mx-1.5 hidden h-5 w-px bg-border sm:block" />

          <span className="hidden items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground sm:flex">
            <span className={`h-2 w-2 rounded-full ${statusColor} ${isOpen ? 'animate-pulse' : ''}`} />
            {statusLabel}
          </span>

          <ThemeToggle />
          <CustomerAccount />

          <button
            onClick={onOpenCart}
            className="relative flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.97]"
          >
            <ShoppingBag className="h-[18px] w-[18px]" />
            <span className="hidden sm:inline">Cart</span>
            {totalItems > 0 && (
              <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-[hsl(var(--jampot-yellow))] px-1.5 text-[11px] font-bold text-[hsl(var(--brand))]">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </nav>
    </header>
  );
};

export default Header;
