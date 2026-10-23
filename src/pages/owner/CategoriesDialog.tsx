import React, { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import type { MenuCategory, MenuExperience } from "@/data/menuData";
import { STATION_LABEL } from "@/lib/kitchen";
import { categorySlug, sortCategories, validateCategoryDrafts } from "@/lib/menuCategories";

interface CategoryDraft {
  key: string;
  /** Present once the category exists in the database. */
  id?: string;
  name: string;
  icon: string;
  station: "A" | "B";
}

interface CategoriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  menu: MenuExperience;
  /** Every category on both menus (ids must stay unique across them). */
  categories: MenuCategory[];
  /** Items per category id, to warn before a category with items is deleted. */
  itemCounts: Map<string, number>;
  onSaved: () => Promise<void> | void;
}

const MENU_LABEL: Record<MenuExperience, string> = { jampot: "Jampot menu", bistro: "Bistro menu" };

const toDrafts = (categories: MenuCategory[], menu: MenuExperience): CategoryDraft[] =>
  sortCategories(categories.filter((category) => category.menu === menu)).map((category) => ({
    key: category.id,
    id: category.id,
    name: category.name,
    icon: category.icon,
    station: category.station ?? "B",
  }));

const CategoriesForm: React.FC<Omit<CategoriesDialogProps, "open">> = ({ onOpenChange, menu, categories, itemCounts, onSaved }) => {
  const { toast } = useToast();
  const [drafts, setDrafts] = useState<CategoryDraft[]>(() => toDrafts(categories, menu));
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (key: string, patch: Partial<CategoryDraft>) =>
    setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));

  const move = (index: number, by: -1 | 1) =>
    setDrafts((current) => {
      const next = [...current];
      const target = index + by;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const remove = (draft: CategoryDraft) => {
    const count = draft.id ? itemCounts.get(draft.id) ?? 0 : 0;
    // A category with items asks once, inline, because its items will move to Others.
    if (count > 0 && confirmKey !== draft.key) {
      setConfirmKey(draft.key);
      return;
    }
    setConfirmKey(null);
    setDrafts((current) => current.filter((item) => item.key !== draft.key));
  };

  const save = async () => {
    const problem = validateCategoryDrafts(drafts);
    if (problem) {
      toast({ title: "Check the categories", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);

    const keptIds = new Set(drafts.flatMap((draft) => (draft.id ? [draft.id] : [])));
    const deletedIds = categories.filter((category) => category.menu === menu && !keptIds.has(category.id)).map((category) => category.id);

    // New categories get a permanent id from their name; renaming later never changes it.
    const taken = new Set(categories.map((category) => category.id));
    const rows = drafts.map((draft, index) => {
      const id = draft.id ?? categorySlug(draft.name, taken);
      taken.add(id);
      return { id, name: draft.name.trim(), icon: draft.icon.trim(), menu, station: draft.station, sort_order: index + 1 };
    });

    let error: { message: string } | null = null;
    if (deletedIds.length) error = (await supabase.from("menu_categories").delete().in("id", deletedIds)).error;
    if (!error && rows.length) error = (await supabase.from("menu_categories").upsert(rows, { onConflict: "id" })).error;

    setSaving(false);
    if (error) {
      toast({ title: "Categories not saved", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Categories saved" });
    await onSaved();
    onOpenChange(false);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Categories · {MENU_LABEL[menu]}</DialogTitle>
        <DialogDescription>
          Rename, reorder, add or delete categories. Customers see them in this order. Items in a deleted category move to Others.
        </DialogDescription>
      </DialogHeader>

      <ul className="space-y-2">
        {drafts.map((draft, index) => {
          const count = draft.id ? itemCounts.get(draft.id) ?? 0 : 0;
          return (
            <li key={draft.key} className="space-y-2 rounded-xl border p-2.5">
              <div className="grid grid-cols-[3.25rem_1fr_auto] items-center gap-2">
                <Input
                  aria-label={`Icon for category ${index + 1}`}
                  value={draft.icon}
                  onChange={(event) => update(draft.key, { icon: event.target.value })}
                  placeholder="🍽️"
                  className="text-center text-lg"
                />
                <Input
                  aria-label={`Category ${index + 1} name`}
                  value={draft.name}
                  maxLength={40}
                  onChange={(event) => update(draft.key, { name: event.target.value })}
                  placeholder="e.g. Sandwiches"
                />
                <div className="flex">
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-8" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${draft.name || "category"} up`}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-8" onClick={() => move(index, 1)} disabled={index === drafts.length - 1} aria-label={`Move ${draft.name || "category"} down`}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-9 w-8 text-destructive hover:text-destructive" onClick={() => remove(draft)} aria-label={`Delete ${draft.name || "category"}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <label className="flex items-center gap-2">
                  Kitchen station
                  <select
                    value={draft.station}
                    onChange={(event) => update(draft.key, { station: event.target.value === "A" ? "A" : "B" })}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                  >
                    <option value="A">A · {STATION_LABEL.A}</option>
                    <option value="B">B · {STATION_LABEL.B}</option>
                  </select>
                </label>
                <span className="tnum">{draft.id ? `${count} ${count === 1 ? "item" : "items"}` : "New"}</span>
              </div>
              {confirmKey === draft.key && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900" role="alert">
                  <span>
                    {count} {count === 1 ? "item" : "items"} will move to Others.
                  </span>
                  <span className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setConfirmKey(null)}>
                      Keep
                    </Button>
                    <Button type="button" size="sm" variant="destructive" className="h-8" onClick={() => remove(draft)}>
                      Delete
                    </Button>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Button
        type="button"
        variant="outline"
        className="w-full gap-2"
        onClick={() => setDrafts((current) => [...current, { key: crypto.randomUUID(), name: "", icon: "", station: menu === "bistro" ? "A" : "B" }])}
      >
        <Plus className="h-4 w-4" /> Add category
      </Button>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" onClick={save} disabled={saving} className="gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save categories
        </Button>
      </div>
    </>
  );
};

/** The form unmounts when the dialog closes, so every opening starts from the saved list. */
const CategoriesDialog: React.FC<CategoriesDialogProps> = ({ open, ...rest }) => (
  <Dialog open={open} onOpenChange={rest.onOpenChange}>
    <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-lg space-y-1 overflow-y-auto rounded-3xl">
      <CategoriesForm {...rest} />
    </DialogContent>
  </Dialog>
);

export default CategoriesDialog;
