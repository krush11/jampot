import { describe, expect, it } from "vitest";
import type { MenuCategory } from "@/data/menuData";
import {
  OTHERS_ID,
  categoriesForMenu,
  categorySlug,
  menuOfCategory,
  resolveCategoryId,
  stationFor,
  validateCategoryDrafts,
} from "@/lib/menuCategories";

const cats: MenuCategory[] = [
  { id: "momos", name: "Momos", icon: "🥟", menu: "jampot", station: "B", sortOrder: 2 },
  { id: "burgers", name: "Burgers", icon: "🍔", menu: "jampot", station: "A", sortOrder: 1 },
  { id: "coffee", name: "Coffee Bar", icon: "☕", menu: "bistro", station: "A", sortOrder: 1 },
];

describe("menu categories", () => {
  it("puts items with no or an unknown category under Others", () => {
    expect(resolveCategoryId("momos", cats)).toBe("momos");
    expect(resolveCategoryId(null, cats)).toBe(OTHERS_ID);
    expect(resolveCategoryId("", cats)).toBe(OTHERS_ID);
    expect(resolveCategoryId("deleted-category", cats)).toBe(OTHERS_ID);
  });

  it("lists a menu's categories in the owner's order with Others last, only when it has items", () => {
    expect(categoriesForMenu(cats, "jampot", ["momos"]).map((c) => c.id)).toEqual(["burgers", "momos"]);
    expect(categoriesForMenu(cats, "jampot", ["momos", OTHERS_ID]).map((c) => c.id)).toEqual(["burgers", "momos", OTHERS_ID]);
    expect(categoriesForMenu(cats, "bistro", [OTHERS_ID]).map((c) => c.id)).toEqual(["coffee"]);
  });

  it("shows Others on the Jampot menu", () => {
    expect(menuOfCategory(OTHERS_ID, cats)).toBe("jampot");
    expect(menuOfCategory("coffee", cats)).toBe("bistro");
  });

  it("uses the category's station and falls back to the keyword rules", () => {
    expect(stationFor("momos", cats)).toBe("B");
    expect(stationFor("burgers", cats)).toBe("A");
    expect(stationFor("cold-shakes", cats)).toBe("A");
    expect(stationFor(null, cats)).toBe("B");
  });

  it("makes a unique, permanent id from a new category's name", () => {
    expect(categorySlug("Sandwiches & Wraps", [])).toBe("sandwiches-wraps");
    expect(categorySlug("Momos", ["momos"])).toBe("momos-2");
    expect(categorySlug("Others", [])).toBe("others-2");
    expect(categorySlug("All", [])).toBe("all-2");
    expect(categorySlug("☕", [])).toBe("category");
  });

  it("validates the category list before saving", () => {
    expect(validateCategoryDrafts([{ name: "Momos", icon: "🥟" }])).toBeNull();
    expect(validateCategoryDrafts([{ name: " ", icon: "" }])).toMatch(/needs a name/);
    expect(validateCategoryDrafts([{ name: "Momos", icon: "" }, { name: "momos", icon: "" }])).toMatch(/twice/);
  });
});
