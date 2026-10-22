import React, { useState } from "react";
import type { MenuAddon, MenuItem } from "@/data/menuData";
import { addonsTotal, pickAddons } from "@/lib/addons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import VegMark from "@/components/VegMark";

type Size = "small" | "large";

interface CustomiseDialogProps {
  item: MenuItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the cart line (size applied) and the chosen add-ons. */
  onAdd: (line: MenuItem, addons: MenuAddon[]) => void;
}

const CustomiseForm: React.FC<Omit<CustomiseDialogProps, "open">> = ({ item, onOpenChange, onAdd }) => {
  const offered = item.addons ?? [];
  const sizes: { id: Size; label: string; price: number }[] = [];
  if (item.priceSmall !== undefined && item.priceSmall !== null) sizes.push({ id: "small", label: "Small", price: item.priceSmall });
  if (item.priceLarge !== undefined && item.priceLarge !== null) sizes.push({ id: "large", label: "Large", price: item.priceLarge });

  const [size, setSize] = useState<Size | null>(sizes[0]?.id ?? null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const chosenSize = sizes.find((option) => option.id === size) ?? null;
  const basePrice = chosenSize ? chosenSize.price : item.price;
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
    const line: MenuItem = chosenSize
      ? { ...item, id: `${item.id}-${chosenSize.id}`, price: chosenSize.price, name: `${item.name} (${chosenSize.label})` }
      : item;
    onAdd(line, chosenAddons);
    onOpenChange(false);
  };

  return (
    <>
      <DialogHeader className="pr-8 text-left">
        <div className="mb-2">
          <VegMark veg={item.isVeg} />
        </div>
        <DialogTitle className="font-display text-2xl">{item.name}</DialogTitle>
        <DialogDescription>{sizes.length > 0 ? "Choose your size and any extras." : "Make it yours with any extras."}</DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        {sizes.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">Size</legend>
            <RadioGroup value={size ?? ""} onValueChange={(value) => setSize(value as Size)} className="grid gap-2">
              {sizes.map((option) => (
                <label
                  key={option.id}
                  htmlFor={`size-${option.id}`}
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                >
                  <span className="flex items-center gap-3">
                    <RadioGroupItem id={`size-${option.id}`} value={option.id} />
                    <span className="font-medium">{option.label}</span>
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
                      <VegMark veg={addon.isVeg} />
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
