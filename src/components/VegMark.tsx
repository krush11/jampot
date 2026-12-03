import React from "react";
import type { Diet } from "@/data/menuData";
import { DIET_LABEL } from "@/lib/diet";

const COLOR: Record<Diet, string> = { veg: "hsl(var(--veg))", egg: "hsl(var(--egg))", nonveg: "hsl(var(--nonveg))" };

/** The printed menu's marks: green dot (veg), orange dot (egg), red triangle (non-veg). */
const VegMark: React.FC<{ diet: Diet; size?: number }> = ({ diet, size = 15 }) => (
  <span
    className="grid flex-none place-items-center rounded-[3px] border-[1.6px]"
    style={{ width: size, height: size, borderColor: COLOR[diet] }}
    role="img"
    aria-label={DIET_LABEL[diet]}
    title={DIET_LABEL[diet]}
  >
    {diet === "nonveg" ? (
      <span
        style={{
          width: 0, height: 0,
          borderLeft: `${size * 0.27}px solid transparent`,
          borderRight: `${size * 0.27}px solid transparent`,
          borderBottom: `${size * 0.47}px solid ${COLOR.nonveg}`,
        }}
      />
    ) : (
      <span className="rounded-full" style={{ width: size * 0.4, height: size * 0.4, background: COLOR[diet] }} />
    )}
  </span>
);

export default VegMark;
