import type { MenuAddon } from "@/data/menuData";

/** The order function accepts at most this many add-ons on one line. */
export const MAX_ADDONS_PER_ITEM = 10;

/** Order-independent key for a set of add-ons, so "egg + cheese" equals "cheese + egg". */
export const addonSignature = (addonIds: string[]): string => [...new Set(addonIds)].sort().join("+");

/**
 * Identifies one cart line. Two lines are the same line only when they are the
 * same item (and variant) with exactly the same add-ons; otherwise they are
 * separate lines, each with its own quantity.
 */
export const cartLineKey = (itemId: string, addonIds: string[], variantId?: string): string => {
  const base = variantId ? `${itemId}@${variantId}` : itemId;
  return addonIds.length > 0 ? `${base}~${addonSignature(addonIds)}` : base;
};

export const addonsTotal = (addons: Pick<MenuAddon, "price">[]): number =>
  addons.reduce((sum, addon) => sum + Number(addon.price), 0);

/** "+ Egg, + Extra cheese", or an empty string when nothing was added. */
export const describeAddons = (addons: Pick<MenuAddon, "name">[]): string =>
  addons.map((addon) => `+ ${addon.name}`).join(", ");

/** Keeps only add-ons that are really offered for the item, in the item's own order. */
export const pickAddons = (offered: MenuAddon[], selectedIds: Iterable<string>): MenuAddon[] => {
  const wanted = new Set(selectedIds);
  return offered.filter((addon) => wanted.has(addon.id)).slice(0, MAX_ADDONS_PER_ITEM);
};
