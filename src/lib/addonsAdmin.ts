/** A row of `menu_item_addons` as the owner console reads it. */
export interface AddonRow {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  is_veg: boolean;
  is_available: boolean;
  sort_order: number;
}

/** An add-on being edited in the item dialog. Prices are strings while typing. */
export interface AddonDraft {
  key: string;
  /** Present once the add-on exists in the database. */
  id?: string;
  name: string;
  price: string;
  isVeg: boolean;
  isAvailable: boolean;
}

/** Matches the limit enforced by the order function. */
export const MAX_ADDONS = 10;

export const blankAddon = (): AddonDraft => ({
  key: crypto.randomUUID(),
  name: "",
  price: "",
  isVeg: true,
  isAvailable: true,
});

export const draftFromRow = (row: AddonRow): AddonDraft => ({
  key: row.id,
  id: row.id,
  name: row.name,
  price: String(row.price),
  isVeg: row.is_veg,
  isAvailable: row.is_available,
});

/** Copies another item's add-ons as brand-new drafts (no ids, so they are inserted). */
export const copyDrafts = (rows: AddonRow[]): AddonDraft[] =>
  [...rows]
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
    .map((row) => ({ ...draftFromRow(row), key: crypto.randomUUID(), id: undefined }));

const normalise = (name: string) => name.trim().toLowerCase();

/** Returns a message for the first problem, or null when the list can be saved. */
export const validateAddonDrafts = (drafts: AddonDraft[]): string | null => {
  if (drafts.length > MAX_ADDONS) return `An item can have at most ${MAX_ADDONS} add-ons.`;

  const seen = new Set<string>();
  for (const draft of drafts) {
    const name = draft.name.trim();
    if (name.length < 1 || name.length > 60) return "Every add-on needs a name (up to 60 characters).";
    if (seen.has(normalise(name))) return `The add-on "${name}" appears twice.`;
    seen.add(normalise(name));

    const price = draft.price.trim() === "" ? Number.NaN : Number(draft.price);
    if (!Number.isFinite(price) || price < 0) return `Enter a valid price for "${name}" (0 for free).`;
  }
  return null;
};

/** Rows ready to upsert. Order in the list becomes the order customers see. */
export const draftsToRows = (drafts: AddonDraft[], menuItemId: string) =>
  drafts.map((draft, index) => ({
    id: draft.id ?? crypto.randomUUID(),
    menu_item_id: menuItemId,
    name: draft.name.trim(),
    price: Number(draft.price),
    is_veg: draft.isVeg,
    is_available: draft.isAvailable,
    sort_order: index + 1,
  }));
