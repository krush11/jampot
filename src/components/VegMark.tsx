import React from "react";

/** Veg (green dot in square) / non-veg (red triangle in square) indicator, design-matched. */
const VegMark: React.FC<{ veg: boolean; size?: number }> = ({ veg, size = 15 }) => (
  <span
    className="grid flex-none place-items-center rounded-[3px] border-[1.6px]"
    style={{ width: size, height: size, borderColor: veg ? "hsl(var(--veg))" : "hsl(var(--nonveg))" }}
    aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
  >
    {veg ? (
      <span className="rounded-full" style={{ width: size * 0.4, height: size * 0.4, background: "hsl(var(--veg))" }} />
    ) : (
      <span
        style={{
          width: 0, height: 0,
          borderLeft: `${size * 0.27}px solid transparent`,
          borderRight: `${size * 0.27}px solid transparent`,
          borderBottom: `${size * 0.47}px solid hsl(var(--nonveg))`,
        }}
      />
    )}
  </span>
);

export default VegMark;
