import React from "react";
import jampotMark from "@/assets/jampot-mark.png";

/** The Café Jampot jar logo. Its white interior keeps it readable on light and dark pages alike. */
const JampotMark: React.FC<{ size?: number; className?: string }> = ({ size = 30, className }) => (
  <img
    src={jampotMark}
    width={size}
    height={size}
    alt=""
    aria-hidden
    draggable={false}
    className={className}
    style={{ flex: "none", objectFit: "contain" }}
  />
);

export default JampotMark;
