import React from "react";
import { motion } from "framer-motion";

const AboutStory: React.FC = () => (
  <section id="about" className="mx-auto w-full max-w-3xl px-6 py-16 sm:py-24">
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.26em] text-muted-foreground">Our story</p>
      <h2 className="font-display text-[clamp(28px,4vw,44px)] font-bold leading-tight tracking-tight">
        A little jar of good mood, right on campus.
      </h2>
      <div className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
        <p>
          Café Jampot opened in 2022 - a small corner where you could grab something honest between
          lectures: hot fries, fresh momos, a cold coffee strong enough for an all-nighter. No frills,
          no shortcuts. Real ingredients, made to order, handed over with a smile.
        </p>
        <p>
          We live inside XLRI, and we've fed enough case crunches and last-minute group projects to know
          exactly what a good day runs on.{" "}
          <span className="font-semibold text-foreground">Good Food. Good Mood. Always.</span>
        </p>
      </div>
      <p className="mt-8 font-display text-xl italic text-primary">Come hungry, leave happy.</p>
    </motion.div>
  </section>
);

export default AboutStory;
