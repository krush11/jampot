import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CreditCard, MousePointerClick, RefreshCw, Shirt, Store } from "lucide-react";
import { JarShape } from "@/components/Hero";
import MerchCard from "@/components/merch/MerchCard";
import { useMerchProducts } from "@/hooks/useMerchProducts";

const STEPS = [
  { icon: MousePointerClick, title: "Pick your piece", sub: "Choose a size or colour. Sold out? Tell us you're interested and we'll know what to bring back." },
  { icon: CreditCard, title: "Pay by UPI", sub: "Scan or tap to pay. We confirm your payment before anything is handed over." },
  { icon: Store, title: "Collect at the café", sub: "Pick it up at Café Jampot, ready and waiting for you." },
];

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.07 * i, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4";

const Merch: React.FC = () => {
  const { data: products, isLoading, isError, refetch, isFetching } = useMerchProducts();
  // Combos (bundles) get their own section below the single items.
  const singles = (products ?? []).filter((product) => !product.is_combo);
  const combos = (products ?? []).filter((product) => product.is_combo);

  useEffect(() => {
    const previous = document.title;
    document.title = "Merch | Cafe Jampot";
    window.scrollTo(0, 0);
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative mx-auto w-full max-w-6xl overflow-hidden px-6 py-14 sm:py-24">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <JarShape className="absolute -right-8 top-2 h-[360px] w-[330px] text-primary opacity-[0.06]" style={{ animation: "jpfloat 9s ease-in-out infinite" }} />
          <div className="absolute right-[26%] top-[8%] h-24 w-24 rounded-full bg-primary opacity-[0.05]" style={{ animation: "jpdrift 16s ease-in-out infinite" }} />
          <div className="absolute -bottom-10 -left-12 h-52 w-52 rounded-full bg-[hsl(var(--jampot-yellow))] opacity-[0.10]" style={{ animation: "jpdrift2 19s ease-in-out infinite" }} />
        </div>

        <div className="relative">
          <motion.p variants={fadeUp} initial="hidden" animate="show" custom={0} className="mb-5 text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
            Jampot merch
          </motion.p>
          <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1} className="max-w-[12ch] font-display text-[clamp(46px,8vw,96px)] font-extrabold leading-[0.98] tracking-[-0.03em] text-foreground">
            XLRI merch, from <span className="text-primary">Jampot.</span>
          </motion.h1>
          <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2} className="mt-6 max-w-[46ch] text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
            Sippers, mugs, diaries and more with the XLRI crest. Order online and pick it up at the café.
          </motion.p>
        </div>
      </section>

      {/* Collection */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-14 sm:pb-20" aria-labelledby="merch-collection">
        <div className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.26em] text-muted-foreground">The collection</p>
          <h2 id="merch-collection" className="font-display text-[clamp(30px,4.5vw,48px)] font-bold leading-none tracking-tight">
            Fresh off the press.
          </h2>
        </div>

        {isLoading ? (
          <div className={GRID} aria-busy="true" aria-label="Loading merch">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <div className="aspect-[4/5] animate-pulse rounded-2xl bg-muted" />
                <div className="mt-3 h-5 w-2/3 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center" role="alert">
            <h3 className="font-display text-xl font-bold">Couldn't load the merch</h3>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Check your connection and try again.</p>
            <button
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-border px-6 text-sm font-semibold transition-colors hover:border-primary"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Try again
            </button>
          </div>
        ) : products && products.length > 0 ? (
          <>
            {singles.length > 0 && (
              <ul className={GRID}>
                {singles.map((product) => (
                  <li key={product.id}>
                    <MerchCard product={product} />
                  </li>
                ))}
              </ul>
            )}
            {combos.length > 0 && (
              <section className={singles.length > 0 ? "mt-14 border-t border-border pt-10 sm:mt-20 sm:pt-14" : ""} aria-labelledby="merch-combos">
                <div className="mb-8">
                  <h2 id="merch-combos" className="font-display text-[clamp(26px,3.6vw,40px)] font-bold leading-none tracking-tight">
                    Combos
                  </h2>
                  <p className="mt-3 max-w-[52ch] text-sm text-muted-foreground sm:text-base">Sets of our merch, sold together at one price.</p>
                </div>
                <ul className={GRID}>
                  {combos.map((product) => (
                    <li key={product.id}>
                      <MerchCard product={product} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center sm:py-20">
            <div className="mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Shirt className="h-8 w-8" />
            </div>
            <h3 className="font-display text-2xl font-bold tracking-tight">Merch is dropping soon</h3>
            <p className="mt-3 max-w-md text-balance text-muted-foreground">
              We're putting the finishing touches on the first collection. Check back shortly, or have a bite while you wait.
            </p>
            <Link
              to="/#menu"
              className="group mt-7 inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-border px-6 py-3 text-sm font-semibold text-foreground transition-all hover:border-primary hover:bg-secondary active:scale-[0.98]"
            >
              Browse the menu
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="border-t border-border bg-secondary/30" aria-labelledby="merch-how">
        <div className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
          <h2 id="merch-how" className="mb-8 text-center font-display text-2xl font-bold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <ol className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, sub }, i) => (
              <motion.li
                key={title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.08, ease: [0.32, 0.72, 0, 1] }}
                className="flex flex-col items-center text-center"
              >
                <div className="relative mb-3 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                  <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground tnum">
                    {i + 1}
                  </span>
                </div>
                <p className="font-display text-base font-semibold text-foreground">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
};

export default Merch;
