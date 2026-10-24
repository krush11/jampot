import { describe, expect, it } from "vitest";
import { cartLineKey } from "@/lib/addons";
import { startingPrice, summariseVariants } from "@/lib/variants";
import { blankVariant, validateVariantDrafts, variantDraftsToRows, type VariantDraft } from "@/lib/variantsAdmin";

const draft = (name: string, price: string, id?: string): VariantDraft => ({ ...blankVariant(), id, name, price });

describe("variants on the menu", () => {
  it("starts from the cheapest variant and summarises the first few", () => {
    const variants = [
      { name: "Family pack", price: 150 },
      { name: "Regular", price: 80 },
      { name: "Mini", price: 50 },
    ];
    expect(startingPrice(variants)).toBe(50);
    expect(summariseVariants(variants)).toBe("Family pack ₹150 · Regular ₹80 · +1 more");
    expect(summariseVariants(variants.slice(0, 2))).toBe("Family pack ₹150 · Regular ₹80");
  });

  it("keeps two variants of the same item on separate cart lines", () => {
    expect(cartLineKey("item", [], "a")).not.toBe(cartLineKey("item", [], "b"));
    expect(cartLineKey("item", ["egg"], "a")).not.toBe(cartLineKey("item", ["egg"], "b"));
    expect(cartLineKey("item", [])).toBe("item");
  });
});

describe("variant editor validation", () => {
  it("accepts a clean list and turns list order into sort order", () => {
    const drafts = [draft("Regular", "80"), draft("Family pack", "150", "existing-id")];
    expect(validateVariantDrafts(drafts)).toBeNull();
    const rows = variantDraftsToRows(drafts, "item-1");
    expect(rows.map((row) => [row.name, row.price, row.sort_order])).toEqual([["Regular", 80, 1], ["Family pack", 150, 2]]);
    expect(rows[1].id).toBe("existing-id");
  });

  it("rejects blank names, duplicate names, and prices that are missing or not above 0", () => {
    expect(validateVariantDrafts([draft("", "10")])).toMatch(/needs a name/);
    expect(validateVariantDrafts([draft("Small", "10"), draft(" small ", "20")])).toMatch(/twice/);
    expect(validateVariantDrafts([draft("Small", "")])).toMatch(/price above 0/);
    expect(validateVariantDrafts([draft("Small", "0")])).toMatch(/price above 0/);
  });

  it("allows no more than 8 variants", () => {
    const nine = Array.from({ length: 9 }, (_, index) => draft(`V${index}`, "10"));
    expect(validateVariantDrafts(nine)).toMatch(/at most 8/);
  });
});
