import { describe, expect, it } from "vitest";
import { fallbackCategories, isCurrentMenu, menuItems } from "@/data/menuData";
import { menuOfCategory } from "@/lib/menuCategories";

const menuOf = (item: { category: string }) => menuOfCategory(item.category, fallbackCategories);

describe("August 2026 PDF menu", () => {
  it("contains the complete 97-item menu with unique stable ids", () => {
    expect(menuItems).toHaveLength(97);
    expect(new Set(menuItems.map((item) => item.id)).size).toBe(menuItems.length);
    expect(isCurrentMenu(menuItems)).toBe(true);
  });

  it("uses only visible menu categories", () => {
    const categoryIds = new Set(fallbackCategories.map((category) => category.id));
    expect(menuItems.every((item) => categoryIds.has(item.category))).toBe(true);
  });

  it("keeps Coffee and Desserts as dedicated featured categories", () => {
    expect(menuItems.filter((item) => item.category === "coffee")).toHaveLength(11);
    expect(menuItems.filter((item) => item.category === "desserts")).toHaveLength(3);
    expect(menuItems.find((item) => item.name === "Affogato")?.price).toBe(70);
    expect(menuItems.find((item) => item.name === "Brownie with Ice Cream")?.price).toBe(100);
  });

  it("keeps the Bistro menu separate from the regular Jampot menu", () => {
    const bistroItems = menuItems.filter((item) => menuOf(item) === "bistro");
    const jampotItems = menuItems.filter((item) => menuOf(item) === "jampot");

    expect(bistroItems).toHaveLength(14);
    expect(jampotItems).toHaveLength(83);
    expect(new Set(bistroItems.map((item) => item.category))).toEqual(new Set(["coffee", "desserts"]));
  });

  it("preserves size variants and non-orderable MRP pricing", () => {
    expect(menuItems.find((item) => item.name === "Salted Fries")).toMatchObject({
      variants: [
        { name: "Small", price: 70 },
        { name: "Large", price: 120 },
      ],
    });
    expect(menuItems.find((item) => item.name === "Cold Drink")).toMatchObject({
      priceLabel: "MRP",
      orderable: false,
    });
  });
});
