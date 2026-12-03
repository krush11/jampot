import React, { useState } from "react";
import type { MenuAddon, MenuItem, MenuVariant } from "@/data/menuData";
import { addonsTotal, pickAddons } from "@/lib/addons";
import { itemDiets } from "@/lib/diet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import VegMark from "@/components/VegMark";

interface CustomiseDialogProps {
  item: MenuItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the cart line (variant applied), the chosen add-ons and the variant. */
  onAdd: (line: MenuItem, addons: MenuAddon[], variant?: MenuVariant) => void;
}

const CustomiseForm: React.FC<Omit<CustomiseDialogProps, "open">> = ({ item, onOpenChange, onAdd }) => {
  const offered = item.addons ?? [];
  const variants = item.variants ?? [];
  const diets = itemDiets(item);

  const [variantId, setVariantId] = useState<string | null>(variants[0]?.id ?? null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const chosenVariant = variants.find((option) => option.id === variantId) ?? null;
  const basePrice = chosenVariant ? chosenVariant.price : item.price;
  const chosenAddons = pickAddons(offered, selected);
  const total = basePrice + addonsTotal(chosenAddons);

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const add = () => {
    const line: MenuItem = chosenVariant
      ? { ...item, price: chosenVariant.price, name: `${item.name} (${chosenVariant.name})` }
      : item;
    onAdd(line, chosenAddons, chosenVariant ?? undefined);
    onOpenChange(false);
  };

  return (
    <>
      <DialogHeader className="pr-8 text-left">
        <div className="mb-2 flex gap-1.5">
          {diets.map((diet) => <VegMark key={diet} diet={diet} />)}
        </div>
        <DialogTitle className="font-display text-2xl">{item.name}</DialogTitle>
        <DialogDescription>{variants.length > 0 ? "Choose an option and any extras." : "Make it yours with any extras."}</DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        {variants.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">Choose an option</legend>
            <RadioGroup value={variantId ?? ""} onValueChange={setVariantId} className="grid gap-2">
              {variants.map((option) => (
                <label
                  key={option.id}
                  htmlFor={`variant-${option.id}`}
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                >
                  <span className="flex items-center gap-3">
                    <RadioGroupItem id={`variant-${option.id}`} value={option.id} />
                    <span className="flex items-center gap-2 font-medium">
                      <VegMark diet={option.diet ?? diets[0]} />
                      {option.name}
                    </span>
                  </span>
                  <span className="font-semibold tnum">₹{option.price}</span>
                </label>
              ))}
            </RadioGroup>
          </fieldset>
        )}

        {offered.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">
              Extras <span className="font-normal text-muted-foreground">(optional)</span>
            </legend>
            <div className="grid gap-2">
              {offered.map((addon) => (
                <label
                  key={addon.id}
                  htmlFor={`addon-${addon.id}`}
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                >
                  <span className="flex items-center gap-3">
                    <Checkbox id={`addon-${addon.id}`} checked={selected.has(addon.id)} onCheckedChange={(checked) => toggle(addon.id, checked === true)} />
                    <span className="flex items-center gap-2 font-medium">
                      {addon.name}
                      <VegMark diet={addon.isVeg ? "veg" : "nonveg"} />
                    </span>
                  </span>
                  <span className="text-sm font-semibold tnum">{addon.price > 0 ? `+₹${addon.price}` : "Free"}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <Button onClick={add} className="h-12 w-full rounded-full text-base font-bold">
        Add to cart · ₹{total}
      </Button>
    </>
  );
};

/** The form sits inside the dialog content, which unmounts on close, so every opening starts fresh. */
const CustomiseDialog: React.FC<CustomiseDialogProps> = ({ open, ...rest }) => (
  <Dialog open={open} onOpenChange={rest.onOpenChange}>
    <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border-primary/15 p-6">
      <CustomiseForm {...rest} />
    </DialogContent>
  </Dialog>
);

export default CustomiseDialog;
