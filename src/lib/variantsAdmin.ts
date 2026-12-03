import type { Diet } from "@/data/menuData";
import { MAX_VARIANTS } from "@/lib/variants";

/** A row of `menu_item_variants` as the owner console reads it. */
export interface VariantRow {
  id: string;
  menu_item_id: string;
  name: string;
  price: number;
  /** Null means the same mark as the item. */
  diet: string | null;
  sort_order: number;
}

/** A variant being edited in the item dialog. Prices are strings while typing. */
export interface VariantDraft {
  key: string;
  /** Present once the variant exists in the database. */
  id?: string;
  name: string;
  price: string;
  /** Empty means the same mark as the item. */
  diet: Diet | "";
}

export const blankVariant = (): VariantDraft => ({ key: crypto.randomUUID(), name: "", price: "", diet: "" });

export const variantDraftFromRow = (row: VariantRow): VariantDraft => ({
  key: row.id,
  id: row.id,
  name: row.name,
  price: String(row.price),
  diet: (row.diet as Diet | null) ?? "",
});

const normalise = (name: string) => name.trim().toLowerCase();

/** Returns a message for the first problem, or null when the list can be saved. */
export const validateVariantDrafts = (drafts: VariantDraft[]): string | null => {
  if (drafts.length > MAX_VARIANTS) return `An item can have at most ${MAX_VARIANTS} variants.`;

  const seen = new Set<string>();
  for (const draft of drafts) {
    const name = draft.name.trim();
    if (name.length < 1 || name.length > 40) return "Every variant needs a name (up to 40 characters).";
    if (seen.has(normalise(name))) return `The variant "${name}" appears twice.`;
    seen.add(normalise(name));

    const price = draft.price.trim() === "" ? Number.NaN : Number(draft.price);
    if (!Number.isFinite(price) || price <= 0) return `Enter a price above 0 for "${name}".`;
  }
  return null;
};

/** Rows ready to upsert. Order in the list becomes the order customers see. */
export const variantDraftsToRows = (drafts: VariantDraft[], menuItemId: string) =>
  drafts.map((draft, index) => ({
    id: draft.id ?? crypto.randomUUID(),
    menu_item_id: menuItemId,
    name: draft.name.trim(),
    price: Number(draft.price),
    diet: draft.diet || null,
    sort_order: index + 1,
  }));
