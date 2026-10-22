import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface Cat {
  id: string;
  name: string;
  count: number;
}

interface CategoryGridProps {
  categories: Cat[];
  onSelect: (id: string) => void;
  eyebrow?: string;
  title?: string;
}

const CategoryGrid: React.FC<CategoryGridProps> = ({
  categories,
  onSelect,
  eyebrow = "The menu",
  title = "Everything we make.",
}) => {
  if (categories.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-10 sm:py-16">
      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.26em] text-muted-foreground">{eyebrow}</p>
        <h2 className="font-display text-[clamp(30px,4.5vw,48px)] font-bold leading-none tracking-tight">{title}</h2>
      </div>

      <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))" }}>
        {categories.map((c, i) => (
          <motion.button
            key={c.id}
            onClick={() => onSelect(c.id)}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-30px" }}
            transition={{ duration: 0.35, delay: Math.min(i, 10) * 0.03, ease: [0.32, 0.72, 0, 1] }}
            className="group flex min-h-[136px] flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-left shadow-[var(--shadow-card)] transition-all hover:-translate-y-1 hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-bold tracking-tight text-muted-foreground tnum">
                {String(i + 1).padStart(2, "0")}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-auto">
              <span className="block text-[16px] font-semibold leading-tight">{c.name}</span>
              <span className="mt-1 block text-[13px] text-muted-foreground">{c.count} {c.count === 1 ? 'item' : 'items'}</span>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
};

export default CategoryGrid;
