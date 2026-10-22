import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { blankAddon, MAX_ADDONS, type AddonDraft } from "@/lib/addonsAdmin";

export interface AddonCopySource {
  id: string;
  name: string;
  count: number;
}

interface AddonsEditorProps {
  drafts: AddonDraft[];
  onChange: (drafts: AddonDraft[]) => void;
  /** Saved add-ons taken out of the list; they're deleted when the item is saved. */
  removed: AddonDraft[];
  onRemove: (draft: AddonDraft) => void;
  onUndoRemove: (draft: AddonDraft) => void;
  /** Other items that already have add-ons, to copy from. */
  copySources: AddonCopySource[];
  onCopyFrom: (itemId: string) => void;
}

const AddonsEditor: React.FC<AddonsEditorProps> = ({ drafts, onChange, removed, onRemove, onUndoRemove, copySources, onCopyFrom }) => {
  const [copyId, setCopyId] = useState("");

  const update = (key: string, patch: Partial<AddonDraft>) =>
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));

  const remove = (draft: AddonDraft) => {
    onChange(drafts.filter((item) => item.key !== draft.key));
    // An add-on that was never saved has nothing to delete in the database.
    if (draft.id) onRemove(draft);
  };

  return (
    <section className="space-y-3 rounded-xl border p-3" aria-labelledby="addons-heading">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="addons-heading" className="text-sm font-semibold">Add-ons</h3>
          <p className="text-xs text-muted-foreground">Optional extras customers can tick for this item, such as Egg for ₹20.</p>
        </div>
        <Button type="button" size="sm" variant="outline" className="shrink-0 gap-1.5" onClick={() => onChange([...drafts, blankAddon()])} disabled={drafts.length >= MAX_ADDONS}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {drafts.length === 0 && <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">No add-ons. Customers add this item straight to the cart.</p>}

      <ul className="space-y-2">
        {drafts.map((draft, index) => (
          <li key={draft.key} className={`grid grid-cols-[1fr_5.5rem_auto] items-center gap-2 rounded-lg border p-2 ${draft.isAvailable ? "" : "opacity-70"}`}>
            <Input
              aria-label={`Add-on ${index + 1} name`}
              value={draft.name}
              maxLength={60}
              placeholder="e.g. Extra cheese"
              onChange={(event) => update(draft.key, { name: event.target.value })}
            />
            <Input
              aria-label={`Add-on ${index + 1} price in rupees`}
              type="number"
              inputMode="decimal"
              min={0}
              step="1"
              value={draft.price}
              placeholder="₹"
              onChange={(event) => update(draft.key, { price: event.target.value })}
            />
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => remove(draft)} aria-label={`Delete add-on ${draft.name || index + 1}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
            <div className="col-span-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <label className="flex items-center gap-2">
                <Switch checked={draft.isVeg} onCheckedChange={(checked) => update(draft.key, { isVeg: checked })} aria-label={`${draft.name || `Add-on ${index + 1}`} is vegetarian`} />
                Vegetarian
              </label>
              <label className="flex items-center gap-2">
                <Switch checked={draft.isAvailable} onCheckedChange={(checked) => update(draft.key, { isAvailable: checked })} aria-label={`${draft.name || `Add-on ${index + 1}`} is available`} />
                Available
              </label>
            </div>
          </li>
        ))}
      </ul>

      {removed.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" role="status">
          <p className="mb-2 font-medium">{removed.length === 1 ? "1 add-on" : `${removed.length} add-ons`} will be deleted when you save:</p>
          <ul className="flex flex-wrap gap-2">
            {removed.map((draft) => (
              <li key={draft.key} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-background px-3 py-1">
                <span className="font-medium">{draft.name || "Untitled"}</span>
                <button type="button" className="min-h-8 rounded-full px-2 font-semibold text-primary hover:underline" onClick={() => onUndoRemove(draft)}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {copySources.length > 0 && (
        <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center">
          <label htmlFor="addons-copy" className="text-xs text-muted-foreground sm:shrink-0">Copy add-ons from</label>
          <select
            id="addons-copy"
            value={copyId}
            onChange={(event) => setCopyId(event.target.value)}
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="">Choose an item…</option>
            {copySources.map((source) => (
              <option key={source.id} value={source.id}>{source.name} ({source.count})</option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!copyId}
            onClick={() => {
              onCopyFrom(copyId);
              setCopyId("");
            }}
          >
            Copy
          </Button>
        </div>
      )}
    </section>
  );
};

export default AddonsEditor;
