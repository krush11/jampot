import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

describe("categories migration", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261024020000_menu_categories.sql"), "utf8");

  it("seeds the shipped categories and drops deleted categories' items into Others", () => {
    for (const id of ["coffee", "desserts", "fries-munchies", "maggi-starters", "eggs", "grill", "pasta", "chinese", "momos", "hot-beverages", "cold-beverages", "mojitos", "burgers"]) {
      expect(sql).toContain(`'${id}'`);
    }
    expect(sql).toMatch(/on delete set null/);
  });

  it("only lets admins change categories", () => {
    expect(sql).toMatch(/categories_admin_write[\s\S]*has_role\(auth\.uid\(\), 'admin'\)/);
  });
});
