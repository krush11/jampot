import type { MenuItem, MenuVariant } from "@/data/menuData";

/** The order function accepts at most this many variants per item. */
export const MAX_VARIANTS = 8;

export const itemHasVariants = (item: Pick<MenuItem, "variants">): boolean => (item.variants?.length ?? 0) > 0;

/** Lowest variant price, for "Starts @ ₹70" on the menu card. */
export const startingPrice = (variants: Pick<MenuVariant, "price">[]): number =>
  variants.reduce((lowest, variant) => Math.min(lowest, variant.price), Number.POSITIVE_INFINITY);

/** "Small ₹70 · Large ₹120", showing the first few and a count of the rest. */
export const summariseVariants = (variants: Pick<MenuVariant, "name" | "price">[], show = 2): string => {
  const shown = variants.slice(0, show).map((variant) => `${variant.name} ₹${variant.price}`);
  const hidden = variants.length - shown.length;
  return hidden > 0 ? `${shown.join(" · ")} · +${hidden} more` : shown.join(" · ");
};
