import type { MenuCategory, MenuExperience } from "@/data/menuData";
import { stationForCategory, type Station } from "@/lib/kitchen";

/** Items with no category, or one that no longer exists, are listed under Others. */
export const OTHERS_ID = "others";

export const OTHERS_CATEGORY: MenuCategory = {
  id: OTHERS_ID,
  name: "Others",
  icon: "🍽️",
  menu: "jampot",
  station: "B",
};

/** Menu order: by the owner's sort order, then by name. */
export const sortCategories = (categories: MenuCategory[]): MenuCategory[] =>
  [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));

/** The category an item is shown under: its own when it exists, otherwise Others. */
export const resolveCategoryId = (categoryId: string | null | undefined, categories: MenuCategory[]): string =>
  categoryId && categories.some((category) => category.id === categoryId) ? categoryId : OTHERS_ID;

/** Which menu a (resolved) category belongs to. Others is on the Jampot menu. */
export const menuOfCategory = (categoryId: string, categories: MenuCategory[]): MenuExperience =>
  categories.find((category) => category.id === categoryId)?.menu ?? "jampot";

/**
 * A menu's categories in order, with Others last, and only when some item is in it.
 * `usedCategoryIds` are the resolved category ids of the items on that menu.
 */
export const categoriesForMenu = (
  categories: MenuCategory[],
  menu: MenuExperience,
  usedCategoryIds: Iterable<string>,
): MenuCategory[] => {
  const list = sortCategories(categories.filter((category) => category.menu === menu));
  if (menu === OTHERS_CATEGORY.menu && new Set(usedCategoryIds).has(OTHERS_ID)) list.push(OTHERS_CATEGORY);
  return list;
};

/** The kitchen station for a category, falling back to the keyword rules for unknown ids. */
export const stationFor = (categoryId: string | null | undefined, categories: MenuCategory[]): Station =>
  categories.find((category) => category.id === categoryId)?.station ?? stationForCategory(categoryId);

/** A URL-safe id for a new category, unique among `takenIds`. It never changes after creation. */
export const categorySlug = (name: string, takenIds: Iterable<string>): string => {
  const taken = new Set(takenIds);
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "category";
  const reserved = new Set(["all", OTHERS_ID]);
  let slug = base;
  for (let n = 2; taken.has(slug) || reserved.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
};

/** Maps a `menu_categories` row to the app's shape. */
export const categoryFromRow = (row: {
  id: string;
  name: string;
  icon: string;
  menu: string;
  station: string;
  sort_order: number;
}): MenuCategory => ({
  id: row.id,
  name: row.name,
  icon: row.icon,
  menu: row.menu === "bistro" ? "bistro" : "jampot",
  station: row.station === "A" ? "A" : "B",
  sortOrder: row.sort_order,
});

/** Returns a message for the first problem, or null when the list can be saved. */
export const validateCategoryDrafts = (drafts: { name: string; icon: string }[]): string | null => {
  const seen = new Set<string>();
  for (const draft of drafts) {
    const name = draft.name.trim();
    if (name.length < 1 || name.length > 40) return "Every category needs a name (up to 40 characters).";
    if (seen.has(name.toLowerCase())) return `The category "${name}" appears twice.`;
    seen.add(name.toLowerCase());
    if ([...draft.icon].length > 8) return `Keep the icon for "${name}" to one emoji.`;
  }
  return null;
};
