import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fallbackCategories, menuItems } from "@/data/menuData";
import { filterByDiet, itemDiets } from "@/lib/diet";
import { menuOfCategory } from "@/lib/menuCategories";

const find = (name: string) => menuItems.find((item) => item.name === name)!;
const options = (name: string) => find(name).variants?.map((variant) => [variant.name, variant.price, variant.diet]);

describe("printed menu", () => {
  it("has all 74 products with unique ids, in known categories", () => {
    expect(menuItems).toHaveLength(74);
    expect(new Set(menuItems.map((item) => item.id)).size).toBe(74);
    const known = new Set(fallbackCategories.map((category) => category.id));
    expect(menuItems.every((item) => known.has(item.category))).toBe(true);
    expect(menuItems.filter((item) => menuOfCategory(item.category, fallbackCategories) === "bistro")).toHaveLength(11);
  });

  it("turns the price columns into marked options", () => {
    expect(options("Chow Mein")).toEqual([["Veg", 140, "veg"], ["Egg", 150, "egg"], ["Chicken", 170, "nonveg"]]);
    expect(options("Plain Maggi")).toEqual([["Veg", 60, "veg"], ["Chicken", 80, "nonveg"]]);
    expect(options("Steamed Momos")).toEqual([
      ["Veg · Small", 70, "veg"], ["Veg · Large", 100, "veg"], ["Chicken · Small", 90, "nonveg"], ["Chicken · Large", 130, "nonveg"],
    ]);
    expect(options("Salted Fries")).toEqual([["Small", 70, "veg"], ["Large", 120, "veg"]]);
    expect(itemDiets(find("Omelette"))).toEqual(["egg"]);
    expect(find("Cold Drink")).toMatchObject({ priceLabel: "MRP", orderable: false });
    expect(menuItems.filter((item) => item.recommended)).toHaveLength(23);
    expect(find("Chilli Chicken").recommended).toBe(true);
    expect(find("Chow Mein").recommended).toBeUndefined();
  });

  it("is the same menu as the database script and the seed", () => {
    for (const file of ["supabase/menu_catalogue.sql", "supabase/seed.sql"]) {
      const sql = readFileSync(resolve(process.cwd(), file), "utf8");
      for (const item of menuItems) {
        expect(sql, `${file}: ${item.name}`).toContain(`('${item.id}', '${item.name}', ${item.price}, '${item.category}', ${item.isVeg}, '${item.diet}', true)`);
        for (const variant of item.variants ?? []) {
          expect(sql).toContain(`('${variant.id}', '${item.id}', '${variant.name}', ${variant.price}, '${variant.diet}',`);
        }
      }
    }
  });
});

describe("veg filter", () => {
  it("keeps a mixed dish but only its matching options; egg counts as non-veg", () => {
    const [veg] = filterByDiet([find("Chow Mein")], "veg");
    expect(veg.variants?.map((variant) => variant.name)).toEqual(["Veg"]);
    const [other] = filterByDiet([find("Chow Mein")], "non-veg");
    expect(other.variants?.map((variant) => variant.name)).toEqual(["Egg", "Chicken"]);
    expect(filterByDiet([find("Chilli Chicken"), find("Omelette")], "veg")).toEqual([]);
    expect(filterByDiet([find("Chilli Paneer")], "non-veg")).toEqual([]);
  });
});
