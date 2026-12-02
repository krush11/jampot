import { describe, expect, it } from "vitest";
import type { MerchVariant, ProductWithVariants } from "@/lib/merch";
import {
  MAX_PER_LINE,
  defaultVariant,
  formatCountdown,
  hasSizeChoice,
  isDefaultLabel,
  productSummary,
  variantAvailability,
  variantPrice,
} from "@/lib/merchShop";

const variant = (over: Partial<MerchVariant> = {}): MerchVariant => ({
  id: crypto.randomUUID(),
  product_id: "p1",
  label: "M",
  price_override: null,
  stock: 0,
  is_active: true,
  sort_order: 0,
  created_at: "2026-10-22T00:00:00Z",
  updated_at: "2026-10-22T00:00:00Z",
  ...over,
});

const product = (over: Partial<ProductWithVariants> = {}, variants: MerchVariant[] = [variant()]): ProductWithVariants => ({
  id: "p1",
  slug: "tee",
  name: "Tee",
  description: null,
  base_price: 499,
  image_paths: [],
  is_active: true,
  is_combo: false,
  expected_arrival: null,
  arrival_note: null,
  sort_order: 0,
  created_at: "2026-10-22T00:00:00Z",
  updated_at: "2026-10-22T00:00:00Z",
  merch_variants: variants,
  ...over,
});

describe("variantAvailability", () => {
  it("is in stock when units are on hand, capped at the per-order limit", () => {
    expect(variantAvailability(product(), variant({ stock: 4 }))).toEqual({ mode: "in_stock", available: 4 });
    expect(variantAvailability(product(), variant({ stock: 50 }))).toEqual({ mode: "in_stock", available: MAX_PER_LINE });
  });

  it("is sold out with no stock: there is no pre-order, only interest", () => {
    expect(variantAvailability(product(), variant({ stock: 0 }))).toEqual({ mode: "sold_out", available: 0 });
  });

  it("stays sold out even when an expected date is set; the date is only information", () => {
    expect(variantAvailability(product({ expected_arrival: "2026-12-01" }), variant()).mode).toBe("sold_out");
  });
});

describe("variantPrice", () => {
  it("uses the override when set, otherwise the base price", () => {
    expect(variantPrice(product(), variant({ price_override: 549 }))).toBe(549);
    expect(variantPrice(product(), variant())).toBe(499);
  });
});

describe("productSummary", () => {
  it("shows no badge when stock is healthy", () => {
    const summary = productSummary(product({}, [variant({ stock: 8 }), variant({ label: "L", stock: 5 })]));
    expect(summary.badge).toBeNull();
    expect(summary.purchasable).toBe(true);
  });

  it("warns when only a few units remain in total", () => {
    const summary = productSummary(product({}, [variant({ stock: 1 }), variant({ label: "L", stock: 2 })]));
    expect(summary.badge).toEqual({ label: "Only 3 left", tone: "warn" });
  });

  it("shows when a sold-out product is due back, and cannot be bought", () => {
    const summary = productSummary(product({ expected_arrival: "2026-11-15" }));
    expect(summary.badge).toEqual({ label: "Sold out · back 15 Nov 2026", tone: "bad" });
    expect(summary.purchasable).toBe(false);
  });

  it("says plain 'Sold out' with no date", () => {
    expect(productSummary(product()).badge?.label).toBe("Sold out");
  });

  it("never mentions pre-orders", () => {
    const labels = [product(), product({ expected_arrival: "2026-11-15" })].map((item) => productSummary(item).badge?.label ?? "");
    labels.forEach((label) => expect(label.toLowerCase()).not.toContain("pre-order"));
  });

  it("ignores inactive variants", () => {
    const summary = productSummary(product({}, [variant({ stock: 9, is_active: false })]));
    expect(summary.purchasable).toBe(false);
  });

  it("is purchasable when at least one size is in stock, even if others are sold out", () => {
    const summary = productSummary(product({}, [variant({ label: "S", stock: 0 }), variant({ label: "M", stock: 6 })]));
    expect(summary.purchasable).toBe(true);
  });

  it("reports a price range when sizes cost different amounts", () => {
    const summary = productSummary(product({}, [variant({ stock: 3 }), variant({ label: "XL", stock: 3, price_override: 599 })]));
    expect(summary.fromPrice).toBe(499);
    expect(summary.hasRange).toBe(true);
  });
});

describe("defaultVariant", () => {
  it("picks the first size that is in stock", () => {
    const sold = variant({ label: "S", stock: 0 });
    const ok = variant({ label: "M", stock: 2 });
    expect(defaultVariant(product({}, [sold, ok]))?.label).toBe("M");
  });

  it("falls back to the first size when everything is sold out, so interest can be shown", () => {
    const first = variant({ label: "S" });
    expect(defaultVariant(product({}, [first, variant({ label: "M" })]))?.label).toBe("S");
  });
});

describe("formatCountdown", () => {
  it("formats minutes and seconds and never goes negative", () => {
    expect(formatCountdown(30 * 60 * 1000)).toBe("30:00");
    expect(formatCountdown(61_000)).toBe("01:01");
    expect(formatCountdown(999)).toBe("00:01");
    expect(formatCountdown(-5000)).toBe("00:00");
  });
});

describe("single-option products", () => {
  it("recognises the Default option however it is written", () => {
    expect(isDefaultLabel("Default")).toBe(true);
    expect(isDefaultLabel("  default ")).toBe(true);
    expect(isDefaultLabel("M")).toBe(false);
  });

  it("offers no size choice when the only option is Default", () => {
    expect(hasSizeChoice([{ label: "Default" }])).toBe(false);
  });

  it("offers a choice for several options, or a single named one", () => {
    expect(hasSizeChoice([{ label: "S" }, { label: "M" }])).toBe(true);
    expect(hasSizeChoice([{ label: "Default" }, { label: "Large" }])).toBe(true);
    expect(hasSizeChoice([{ label: "One size" }])).toBe(true);
  });
});
