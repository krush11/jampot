import type { Diet, MenuItem } from "@/data/menuData";
import type { VegFilterType } from "@/components/VegFilter";

export const DIET_LABEL: Record<Diet, string> = { veg: "Vegetarian", egg: "Contains egg", nonveg: "Non-vegetarian" };

const ORDER: Diet[] = ["veg", "egg", "nonveg"];

export const toDiet = (value: string | null | undefined, isVeg: boolean): Diet =>
  value === "veg" || value === "egg" || value === "nonveg" ? value : isVeg ? "veg" : "nonveg";

type WithDiet = Pick<MenuItem, "diet" | "isVeg" | "variants">;

const ownDiet = (item: WithDiet): Diet => toDiet(item.diet, item.isVeg);

/** Every mark an item carries, e.g. Chow Mein is veg, egg and non-veg. */
export const itemDiets = (item: WithDiet): Diet[] => {
  const own = ownDiet(item);
  const found = new Set(item.variants?.length ? item.variants.map((variant) => variant.diet ?? own) : [own]);
  return ORDER.filter((diet) => found.has(diet));
};

/** Items matching the veg / non-veg switch, with only their matching options. Egg counts as non-veg. */
export const filterByDiet = <T extends WithDiet>(items: T[], filter: VegFilterType): T[] => {
  if (filter === "all") return items;
  const matches = (diet: Diet) => (diet === "veg") === (filter === "veg");

  return items.flatMap((item) => {
    const own = ownDiet(item);
    if (!item.variants?.length) return matches(own) ? [item] : [];
    const variants = item.variants.filter((variant) => matches(variant.diet ?? own));
    return variants.length > 0 ? [{ ...item, variants }] : [];
  });
};
