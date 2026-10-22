import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import MenuItem from "@/components/MenuItem";
import { MenuItem as MenuItemType } from "@/data/menuData";

interface ChefsPicksProps {
  items: MenuItemType[];
  eyebrow?: string;
  title?: string;
  canOrder?: boolean;
}

const ChefsPicks: React.FC<ChefsPicksProps> = ({
  items,
  eyebrow = "Chef's picks",
  title = "What we'd order first.",
  canOrder = true,
}) => {
  if (items.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.26em] text-muted-foreground">{eyebrow}</p>
          <h2 className="font-display text-[clamp(30px,4.5vw,48px)] font-bold leading-none tracking-tight">{title}</h2>
        </div>
        <button
          onClick={() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" })}
          className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary"
        >
          See full menu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </button>
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
        {items.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.4, delay: Math.min(i, 6) * 0.05, ease: [0.32, 0.72, 0, 1] }}
          >
            <MenuItem item={item} canOrder={canOrder} />
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default ChefsPicks;
