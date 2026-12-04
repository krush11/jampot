import React, { memo, useState } from 'react';
import { MenuItem as MenuItemType } from '@/data/menuData';
import { useCart } from '@/context/CartContext';
import { ChefHat } from 'lucide-react';
import VegMark from '@/components/VegMark';
import CustomiseDialog from '@/components/CustomiseDialog';
import { itemDiets } from '@/lib/diet';
import { itemHasVariants, startingPrice } from '@/lib/variants';
import type { MenuVariant } from '@/data/menuData';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MenuItemProps {
  item: MenuItemType;
  featured?: boolean;
  /** False while the café is closed: the card stays visible but cannot be ordered. */
  canOrder?: boolean;
}

const MenuItem: React.FC<MenuItemProps> = memo(({ item, featured = false, canOrder = true }) => {
  const { items, addItem, updateQuantity } = useCart();
  const [variantDialogOpen, setVariantDialogOpen] = useState(false);
  const [customiseOpen, setCustomiseOpen] = useState(false);

  // Items with add-ons open the customise dialog instead of adding straight away.
  const hasAddons = (item.addons?.length ?? 0) > 0;
  const inCartCount = items
    .filter((i) => i.id === item.id)
    .reduce((sum, i) => sum + i.quantity, 0);

  const customiseButton = (
    <button
      type="button"
      onClick={() => setCustomiseOpen(true)}
      className="flex min-h-10 flex-none items-center gap-2 rounded-full border border-primary bg-transparent px-5 py-2 text-[13px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
      aria-label={inCartCount > 0 ? `Customise ${item.name}, ${inCartCount} in your cart` : `Customise ${item.name}`}
    >
      Customise
      {inCartCount > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">{inCartCount}</span>
      )}
    </button>
  );

  const control = (displayPrice: number) => {
    if (hasAddons) return customiseButton;

    // A plain line has lineId === id; customised lines of the same item are separate lines.
    const cartItemId = item.id;
    const quantity = items.find((i) => i.lineId === cartItemId)?.quantity || 0;

    if (quantity === 0) {
      return (
        <button
          onClick={() => addItem({ ...item, id: cartItemId, price: displayPrice })}
          className="flex-none min-h-10 rounded-full border border-primary bg-transparent px-5 py-2 text-[13px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          Add
        </button>
      );
    }
    return (
      <span className="flex flex-none items-center gap-0.5 rounded-full bg-primary p-1 text-primary-foreground">
        <button onClick={() => updateQuantity(cartItemId, quantity - 1)} className="grid h-8 w-8 place-items-center rounded-full text-lg leading-none" aria-label="Decrease">−</button>
        <span className="min-w-[16px] text-center text-[13px] font-bold tnum">{quantity}</span>
        <button onClick={() => addItem({ ...item, id: cartItemId, price: displayPrice })} className="grid h-8 w-8 place-items-center rounded-full text-lg leading-none" aria-label="Increase">+</button>
      </span>
    );
  };

  const hasVariants = itemHasVariants(item);
  const diets = itemDiets(item);

  const addVariant = (variant: MenuVariant) => {
    addItem({ ...item, price: variant.price, name: `${item.name} (${variant.name})` }, { variant });
    setVariantDialogOpen(false);
  };

  return (
    <>
      <article
        className={`menu-card group flex h-full min-h-[150px] flex-col gap-3.5 ${
          featured
            ? "border-primary/20 bg-background/90 shadow-[0_18px_50px_-32px_hsl(var(--primary)/0.75)]"
            : ""
        }`}
      >
        <div className="flex items-center gap-1.5">
          {diets.map((diet) => <VegMark key={diet} diet={diet} />)}
          {item.recommended && (
            <span
              className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary"
              title="Highly recommended"
            >
              <ChefHat className="h-3.5 w-3.5" aria-hidden /> Certified banger
            </span>
          )}
        </div>

        <div className="flex-1">
          <h3 className="font-display text-lg font-bold leading-tight tracking-tight text-foreground">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3.5">
          {hasVariants ? (
            <>
              <span className="text-[15px] font-bold tnum text-foreground">
                Starts @ ₹{startingPrice(item.variants ?? [])}
              </span>
              {canOrder && (hasAddons ? customiseButton : (
              <button
                type="button"
                onClick={() => setVariantDialogOpen(true)}
                className="flex-none min-h-10 rounded-full border border-primary bg-transparent px-5 py-2 text-[13px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                Add
              </button>
              ))}
            </>
          ) : (
            <>
              <span className="text-[19px] font-bold tnum">
                {item.priceLabel ?? `₹${item.price}`}
              </span>
              {!canOrder ? null : item.orderable === false ? (
                <span className="rounded-full bg-muted px-3 py-2 text-[12px] font-semibold text-muted-foreground">
                  At counter
                </span>
              ) : (
                control(item.price)
              )}
            </>
          )}
        </div>
      </article>

      {hasAddons && canOrder && (
        <CustomiseDialog item={item} open={customiseOpen} onOpenChange={setCustomiseOpen} onAdd={(line, addons, variant) => addItem(line, { addons, variant })} />
      )}

      {hasVariants && !hasAddons && canOrder && (
        <Dialog open={variantDialogOpen} onOpenChange={setVariantDialogOpen}>
          <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-3xl border-primary/15 p-6">
            <DialogHeader className="pr-8 text-left">
              <div className="mb-2 flex gap-1.5">
                {diets.map((diet) => <VegMark key={diet} diet={diet} />)}
              </div>
              <DialogTitle className="font-display text-2xl">Choose an option</DialogTitle>
              <DialogDescription>
                {item.name} · Select one to add to your cart.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2 grid gap-3">
              {(item.variants ?? []).map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  aria-label={`Add ${item.name} ${variant.name} for ₹${variant.price}`}
                  onClick={() => addVariant(variant)}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-left transition-colors hover:border-primary"
                >
                  <span className="flex min-w-0 items-center gap-2.5 font-display text-lg font-bold">
                    <VegMark diet={variant.diet ?? diets[0]} />
                    {variant.name}
                  </span>
                  <span className="text-xl font-bold tnum text-primary">₹{variant.price}</span>
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
});

MenuItem.displayName = 'MenuItem';

export default MenuItem;
