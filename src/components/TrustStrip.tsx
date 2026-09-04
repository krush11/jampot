import React from "react";
import { motion } from "framer-motion";
import { Leaf, Heart, HandHeart } from "lucide-react";

const VALUES = [
  { icon: Leaf, title: "Real ingredients", sub: "Fresh produce, honest portions, nothing reheated from yesterday." },
  { icon: Heart, title: "Made with care", sub: "Every plate cooked to order. Good mood starts in the kitchen." },
  { icon: HandHeart, title: "Warm service", sub: "Quick between classes, unhurried when you stay." },
];

const TrustStrip: React.FC = () => (
  <section className="border-t border-border bg-secondary/30">
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 px-6 py-10 sm:grid-cols-3">
      {VALUES.map(({ icon: Icon, title, sub }, i) => (
        <motion.div
          key={title}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.4, delay: i * 0.08, ease: [0.32, 0.72, 0, 1] }}
          className="flex flex-col items-center text-center"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <p className="font-display text-base font-semibold text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{sub}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default TrustStrip;
