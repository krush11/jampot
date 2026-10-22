import React, { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Clock } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MerchCartSheet from "@/components/merch/MerchCartSheet";
import { MerchCartProvider, useMerchCart } from "@/context/MerchCartContext";
import { formatCountdown } from "@/lib/merchShop";

/** Reminds the customer that stock is on hold for an unpaid order while the cart is closed. */
const PendingPaymentBanner: React.FC = () => {
  const { pending, isOpen, setOpen, setPending } = useMerchCart();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  if (!pending || isOpen) return null;
  const msLeft = Date.parse(pending.reservedUntil) - now;

  if (msLeft <= 0) {
    return (
      <div className="fixed inset-x-0 bottom-4 z-40 px-4" role="status">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 pl-4 shadow-xl">
          <span className="text-sm">Your reservation expired.</span>
          <button onClick={() => setPending(null)} className="min-h-10 rounded-full px-4 text-sm font-semibold text-primary">
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 px-4">
      <button
        onClick={() => setOpen(true)}
        className="mx-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-left text-primary-foreground shadow-xl transition-transform active:scale-[0.99]"
      >
        <span className="flex items-center gap-2.5 text-sm font-semibold">
          <Clock className="h-4 w-4" /> Complete your payment
        </span>
        <span className="text-sm tnum">{formatCountdown(msLeft)} left</span>
      </button>
    </div>
  );
};

const MerchShell: React.FC = () => {
  const cart = useMerchCart();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // A client-side navigation doesn't move focus or announce a new page, so send
  // keyboard and screen-reader users to the start of the new content.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#merch-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <Header active="merch" onOpenCart={() => cart.setOpen(true)} cartCount={cart.totalItems} />
      <main id="merch-main" ref={main} tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
      <PendingPaymentBanner />
      <MerchCartSheet />
    </div>
  );
};

/** Shared by /merch and /merch/:slug so the cart and a pending payment survive navigation. */
const MerchLayout: React.FC = () => (
  <MerchCartProvider>
    <MerchShell />
  </MerchCartProvider>
);

export default MerchLayout;
