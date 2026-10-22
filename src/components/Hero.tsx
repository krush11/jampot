import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface HeroProps {
  isOpen: boolean;
  dineInOnly?: boolean;
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.07 * i, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

const scrollToMenu = () => {
  document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
};

/** Decorative jar mark used as a floating background shape. */
export const JarShape: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 40 44" {...props}>
    <rect x="6.5" y="14" width="27" height="26" rx="10" fill="currentColor" />
    <path d="M6 12.5 C6 8 12 5 20 5 C28 5 34 8 34 12.5 C34 15.5 6 15.5 6 12.5 Z" fill="currentColor" />
    <rect x="9" y="3" width="22" height="5" rx="2.5" fill="currentColor" />
  </svg>
);

const Hero: React.FC<HeroProps> = ({ isOpen, dineInOnly }) => {
  const statusLine = isOpen
    ? "80+ items · made to order · open till late"
    : dineInOnly
    ? "Dine-in open on campus · delivery resumes soon"
    : "We're closed right now · drop by a little later";

  return (
    <section className="relative mx-auto w-full max-w-6xl overflow-hidden px-6 py-14 sm:py-24">
      {/* floating background shapes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <JarShape className="absolute -right-8 top-2 h-[360px] w-[330px] text-primary opacity-[0.06]" style={{ animation: "jpfloat 9s ease-in-out infinite" }} />
        <div className="absolute right-[24%] top-[6%] h-28 w-28 rounded-full bg-primary opacity-[0.05]" style={{ animation: "jpdrift 16s ease-in-out infinite" }} />
        <div className="absolute -left-12 -bottom-8 h-52 w-52 rounded-full bg-[hsl(var(--jampot-yellow))] opacity-[0.10]" style={{ animation: "jpdrift2 19s ease-in-out infinite" }} />
        <svg width="30" height="30" viewBox="0 0 24 24" fill="hsl(var(--jampot-yellow))" className="absolute left-[8%] top-[30%] hidden opacity-20 md:block" style={{ animation: "jpspin 26s linear infinite" }}>
          <path d="M12 2l2.4 6.9L21 9.3l-5.4 4.2L17.7 21 12 16.9 6.3 21l2.1-7.5L3 9.3l6.6-.4z" />
        </svg>
      </div>

      <div className="relative">
        <motion.p variants={fadeUp} initial="hidden" animate="show" custom={0} className="mb-5 text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground">
          Inside XLRI · Est. 2022
        </motion.p>

        <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1} className="max-w-[15ch] font-display text-[clamp(46px,8vw,96px)] font-extrabold leading-[0.98] tracking-[-0.03em] text-foreground">
          Good food,<br />
          <span className="text-primary">good mood,</span> always.
        </motion.h1>

        <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2} className="mt-6 max-w-[46ch] text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
          Fries, momos, pasta and cold coffee, made fresh in our corner of campus. Order ahead, or grab a table — your call.
        </motion.p>

        <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3} className="mt-9 flex flex-wrap gap-3.5">
          <button onClick={scrollToMenu} className="inline-flex items-center gap-2.5 rounded-full bg-primary px-7 py-4 text-base font-semibold text-primary-foreground transition-all duration-200 ease-premium hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98]">
            Order online <ArrowRight className="h-[18px] w-[18px]" />
          </button>
          <button onClick={scrollToMenu} className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-border bg-transparent px-6 py-4 text-base font-semibold text-foreground transition-all duration-200 hover:border-primary hover:bg-secondary active:scale-[0.98]">
            I'm dining in
          </button>
        </motion.div>

        <motion.p variants={fadeUp} initial="hidden" animate="show" custom={4} className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {statusLine}
        </motion.p>
      </div>
    </section>
  );
};

export default Hero;
