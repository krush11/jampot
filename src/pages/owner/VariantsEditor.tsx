import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Diet } from "@/data/menuData";
import { MAX_VARIANTS } from "@/lib/variants";
import { blankVariant, type VariantDraft } from "@/lib/variantsAdmin";

interface VariantsEditorProps {
  drafts: VariantDraft[];
  onChange: (drafts: VariantDraft[]) => void;
  /** Called when a saved variant is taken out of the list; it is deleted when the item is saved. */
  onRemove: (draft: VariantDraft) => void;
}

const VariantsEditor: React.FC<VariantsEditorProps> = ({ drafts, onChange, onRemove }) => {
  const update = (key: string, patch: Partial<VariantDraft>) =>
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));

  const remove = (draft: VariantDraft) => {
    onChange(drafts.filter((item) => item.key !== draft.key));
    // A variant that was never saved has nothing to delete in the database.
    if (draft.id) onRemove(draft);
  };

  return (
    <section className="space-y-3 rounded-xl border p-3" aria-labelledby="variants-heading">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="variants-heading" className="text-sm font-semibold">Variants</h3>
          <p className="text-xs text-muted-foreground">
            Sizes or types with their own price, such as Veg ₹140 and Chicken ₹170. Customers choose one.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" className="shrink-0 gap-1.5" onClick={() => onChange([...drafts, blankVariant()])} disabled={drafts.length >= MAX_VARIANTS}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {drafts.length === 0 && (
        <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
          No variants. This item is sold at the single price above.
        </p>
      )}

      <ul className="space-y-2">
        {drafts.map((draft, index) => (
          <li key={draft.key} className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-2 rounded-lg border p-2">
            <Input
              aria-label={`Variant ${index + 1} name`}
              value={draft.name}
              maxLength={40}
              placeholder="e.g. Family pack"
              onChange={(event) => update(draft.key, { name: event.target.value })}
            />
            <Input
              aria-label={`Variant ${index + 1} price in rupees`}
              type="number"
              inputMode="decimal"
              min={1}
              step="1"
              value={draft.price}
              placeholder="₹"
              onChange={(event) => update(draft.key, { price: event.target.value })}
            />
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => remove(draft)} aria-label={`Delete variant ${draft.name || index + 1}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
            <select
              aria-label={`Variant ${index + 1} veg, egg or non-veg`}
              value={draft.diet}
              onChange={(event) => update(draft.key, { diet: event.target.value as Diet | "" })}
              className="col-span-3 h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">Same mark as the item</option>
              <option value="veg">Veg</option>
              <option value="egg">Egg</option>
              <option value="nonveg">Non-veg</option>
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default VariantsEditor;
