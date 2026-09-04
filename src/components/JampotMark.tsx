import React from "react";

/** The Café Jampot jar mark (plum jar, gold lid + tree) — adapts to the theme. */
const JampotMark: React.FC<{ size?: number; className?: string }> = ({ size = 30, className }) => (
  <svg viewBox="0 0 40 44" width={size} height={(size * 44) / 40} className={className} style={{ flex: "none" }} aria-hidden>
    <rect x="6.5" y="14" width="27" height="26" rx="10" fill="hsl(var(--primary))" />
    <path d="M6 12.5 C6 8 12 5 20 5 C28 5 34 8 34 12.5 C34 15.5 6 15.5 6 12.5 Z" fill="hsl(var(--jampot-yellow))" />
    <rect x="9" y="3" width="22" height="5" rx="2.5" fill="hsl(var(--jampot-yellow))" />
    <circle cx="20" cy="25" r="7.3" fill="hsl(var(--jampot-yellow))" />
    <rect x="18.7" y="29" width="2.6" height="9" rx="1.3" fill="hsl(var(--jampot-yellow))" />
  </svg>
);

export default JampotMark;
