import { formatArrival, LOW_STOCK_THRESHOLD, type MerchProduct, type MerchVariant, type ProductWithVariants, type SkuTone } from "@/lib/merch";

/** The database allows at most 10 of one variant per order. */
export const MAX_PER_LINE = 10;

export type VariantMode = "in_stock" | "sold_out";

export interface VariantAvailability {
  mode: VariantMode;
  /** Most units a customer can add for this variant right now. */
  available: number;
}

export const variantPrice = (product: MerchProduct, variant: MerchVariant): number =>
  Number(variant.price_override ?? product.base_price);

/** Mirrors the rules in `place_merch_order`; the server stays the authority. */
export const variantAvailability = (product: MerchProduct, variant: MerchVariant): VariantAvailability => {
  void product;
  if (variant.stock > 0) return { mode: "in_stock", available: Math.min(variant.stock, MAX_PER_LINE) };
  return { mode: "sold_out", available: 0 };
};

export const activeVariants = (product: ProductWithVariants): MerchVariant[] =>
  product.merch_variants.filter((variant) => variant.is_active);

export interface ProductSummary {
  badge: { label: string; tone: SkuTone } | null;
  purchasable: boolean;
  /** Lowest price among the variants; `hasRange` is true when sizes differ in price. */
  fromPrice: number;
  hasRange: boolean;
}

export const productSummary = (product: ProductWithVariants): ProductSummary => {
  const variants = activeVariants(product);
  const states = variants.map((variant) => ({ variant, ...variantAvailability(product, variant) }));
  const inStock = states.filter((state) => state.mode === "in_stock");

  const prices = (variants.length ? variants : []).map((variant) => variantPrice(product, variant));
  const fromPrice = prices.length ? Math.min(...prices) : Number(product.base_price);
  const hasRange = prices.length > 0 && Math.max(...prices) !== fromPrice;

  const unitsLeft = inStock.reduce((sum, state) => sum + state.variant.stock, 0);

  let badge: ProductSummary["badge"] = null;
  if (inStock.length) {
    if (unitsLeft <= LOW_STOCK_THRESHOLD) badge = { label: `Only ${unitsLeft} left`, tone: "warn" };
  } else {
    badge = {
      label: product.expected_arrival ? `Sold out · back ${formatArrival(product.expected_arrival)}` : "Sold out",
      tone: "bad",
    };
  }

  return { badge, purchasable: inStock.length > 0, fromPrice, hasRange };
};

/** First variant a customer can actually buy, used as the default selection. */
export const defaultVariant = (product: ProductWithVariants): MerchVariant | null => {
  const variants = activeVariants(product);
  return variants.find((variant) => variantAvailability(product, variant).mode === "in_stock")
    ?? variants[0]
    ?? null;
};

/** A product with a single "Default" option has no size for the customer to choose. */
export const isDefaultLabel = (label: string): boolean => label.trim().toLowerCase() === "default";

export const hasSizeChoice = (variants: { label: string }[]): boolean =>
  !(variants.length === 1 && isDefaultLabel(variants[0].label));

/** `mm:ss` for the payment hold countdown; never negative. */
export const formatCountdown = (msLeft: number): string => {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};
