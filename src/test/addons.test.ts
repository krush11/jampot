import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { MenuAddon } from "@/data/menuData";
import { addonSignature, addonsTotal, cartLineKey, describeAddons, MAX_ADDONS_PER_ITEM, pickAddons } from "@/lib/addons";
import {
  blankAddon,
  copyDrafts,
  draftFromRow,
  draftsToRows,
  MAX_ADDONS,
  validateAddonDrafts,
  type AddonDraft,
  type AddonRow,
} from "@/lib/addonsAdmin";

const addon = (id: string, name: string, price: number, isVeg = true): MenuAddon => ({ id, name, price, isVeg });

describe("cart lines with add-ons", () => {
  it("treats the same add-ons in any order as the same line", () => {
    expect(addonSignature(["b", "a"])).toBe(addonSignature(["a", "b"]));
    expect(cartLineKey("item", ["b", "a"])).toBe(cartLineKey("item", ["a", "b"]));
  });

  it("keeps a plain item's line key equal to its id, and customised versions apart", () => {
    expect(cartLineKey("item", [])).toBe("item");
    expect(cartLineKey("item", ["egg"])).not.toBe("item");
    expect(cartLineKey("item", ["egg"])).not.toBe(cartLineKey("item", ["egg", "cheese"]));
  });

  it("ignores a repeated add-on id", () => {
    expect(cartLineKey("item", ["egg", "egg"])).toBe(cartLineKey("item", ["egg"]));
  });

  it("keeps different sizes of the same dish on different lines", () => {
    expect(cartLineKey("dish-small", ["egg"])).not.toBe(cartLineKey("dish-large", ["egg"]));
  });

  it("totals add-on prices and describes them for the cart and kitchen", () => {
    const chosen = [addon("1", "Egg", 20), addon("2", "Extra cheese", 20)];
    expect(addonsTotal(chosen)).toBe(40);
    expect(addonsTotal([])).toBe(0);
    expect(describeAddons(chosen)).toBe("+ Egg, + Extra cheese");
    expect(describeAddons([])).toBe("");
  });

  it("only keeps add-ons that are really offered, in the item's own order", () => {
    const offered = [addon("1", "Egg", 20), addon("2", "Cheese", 20), addon("3", "Toast", 10)];
    expect(pickAddons(offered, ["3", "1", "zzz"]).map((a) => a.id)).toEqual(["1", "3"]);
  });

  it("never selects more add-ons than the order function accepts", () => {
    const many = Array.from({ length: MAX_ADDONS_PER_ITEM + 5 }, (_, i) => addon(String(i), `A${i}`, 1));
    expect(pickAddons(many, many.map((a) => a.id))).toHaveLength(MAX_ADDONS_PER_ITEM);
  });
});

describe("add-on editing", () => {
  const draft = (over: Partial<AddonDraft> = {}): AddonDraft => ({ ...blankAddon(), name: "Egg", price: "20", ...over });

  it("accepts a valid list, including a free add-on", () => {
    expect(validateAddonDrafts([draft(), draft({ name: "Pepper", price: "0" })])).toBeNull();
    expect(validateAddonDrafts([])).toBeNull();
  });

  it("requires a name and a numeric, non-negative price", () => {
    expect(validateAddonDrafts([draft({ name: "  " })])).toMatch(/needs a name/);
    expect(validateAddonDrafts([draft({ price: "" })])).toMatch(/valid price/);
    expect(validateAddonDrafts([draft({ price: "abc" })])).toMatch(/valid price/);
    expect(validateAddonDrafts([draft({ price: "-5" })])).toMatch(/valid price/);
  });

  it("rejects duplicate names however they are cased or spaced", () => {
    expect(validateAddonDrafts([draft({ name: "Egg" }), draft({ name: "  egg " })])).toMatch(/twice/);
  });

  it("rejects more add-ons than an item can have", () => {
    const tooMany = Array.from({ length: MAX_ADDONS + 1 }, (_, i) => draft({ name: `A${i}` }));
    expect(validateAddonDrafts(tooMany)).toMatch(/at most/);
  });

  it("turns drafts into rows in list order with trimmed names and numeric prices", () => {
    const rows = draftsToRows([draft({ name: " Egg ", price: "20" }), draft({ name: "Cheese", price: "15.5", isVeg: false })], "item-1");
    expect(rows.map((r) => [r.name, r.price, r.sort_order, r.menu_item_id, r.is_veg])).toEqual([
      ["Egg", 20, 1, "item-1", true],
      ["Cheese", 15.5, 2, "item-1", false],
    ]);
    // New add-ons get an id; existing ones keep theirs.
    expect(rows[0].id).toBeTruthy();
    expect(draftsToRows([draft({ id: "keep-me" })], "item-1")[0].id).toBe("keep-me");
  });

  it("copies another item's add-ons as new ones, in their order", () => {
    const rows: AddonRow[] = [
      { id: "b", menu_item_id: "x", name: "Toast", price: 20, is_veg: true, is_available: true, sort_order: 2 },
      { id: "a", menu_item_id: "x", name: "Egg", price: 20, is_veg: false, is_available: true, sort_order: 1 },
    ];
    const copies = copyDrafts(rows);
    expect(copies.map((c) => c.name)).toEqual(["Egg", "Toast"]);
    expect(copies.every((c) => c.id === undefined)).toBe(true);
    expect(draftFromRow(rows[1]).id).toBe("a");
  });
});

describe("add-ons migration contract", () => {
  const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261023000000_menu_addons.sql"), "utf8").toLowerCase();

  it("creates the table with row level security and customer-safe reads", () => {
    expect(sql).toContain("create table public.menu_item_addons");
    expect(sql).toContain("alter table public.menu_item_addons enable row level security");
    expect(sql).toContain("create policy addons_public_read");
    expect(sql).toContain("is_available and exists");
    expect(sql).toContain("revoke all on public.menu_item_addons from anon, authenticated");
  });

  it("limits writes to admins and lets staff only switch availability through a function", () => {
    expect(sql).toContain("create policy addons_admin_write");
    expect(sql).toContain("public.has_role(auth.uid(), 'admin')");
    expect(sql).toContain("create or replace function public.set_addon_availability");
    expect(sql).toContain("grant execute on function public.set_addon_availability(uuid, boolean) to authenticated");
    expect(sql).not.toMatch(/grant [^;]*update[^;]*menu_item_addons to anon/);
  });

  it("prices add-ons on the server and only accepts add-ons that belong to the same item", () => {
    const start = sql.indexOf("create or replace function public.place_order(");
    const body = sql.slice(start);
    expect(body).toContain("a.menu_item_id = v_menu.id");
    expect(body).toContain("a.is_available = true");
    expect(body).toContain("a.id = any(v_addon_ids)");
    expect(body).toContain("(v_price + v_addon_total) * v_quantity");
    // The browser's own prices are never read.
    expect(body).not.toMatch(/\(addon ->> 'price'\)|a ->> 'price'/);
    expect(body).toContain("jsonb_array_length(v_line -> 'addons') > 10");
  });

  it("converts the old extras into add-ons before deleting them as dishes", () => {
    const converted = sql.indexOf("insert into public.menu_item_addons");
    const deleted = sql.indexOf("delete from public.menu_items");
    expect(converted).toBeGreaterThan(-1);
    expect(deleted).toBeGreaterThan(converted);
    for (const name of ["add on egg", "extra 2 toasted bread", "extra cheese"]) {
      expect(sql).toContain(name);
    }
  });
});
