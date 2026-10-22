import React, { useMemo, useState } from "react";
import { CalendarClock, Check, ImageOff, Loader2, PackagePlus, Pencil, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import InterestDialog from "@/pages/owner/merch/InterestDialog";
import ProductEditor from "@/pages/owner/merch/ProductEditor";
import {
  formatArrival,
  merchImageUrl,
  money,
  parseVariantChips,
  skuStatus,
  todayIso,
  toneClass,
  type MerchSku,
  type ProductWithVariants,
} from "@/lib/merch";

interface SkuOverviewProps {
  skus: MerchSku[];
  products: ProductWithVariants[];
  role: "admin" | "staff";
  toVerify: number;
  onChanged: () => Promise<void>;
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : "Please try again.");

/* ------------------------------------------------------------------ */
/* One expected arrival date per SKU, however many variants it has.    */
/* ------------------------------------------------------------------ */

const ArrivalControl: React.FC<{ sku: MerchSku; onSaved: () => Promise<void> }> = ({ sku, onSaved }) => {
  const { toast } = useToast();
  const savedDate = sku.expected_arrival ?? "";
  const savedNote = sku.arrival_note ?? "";
  const [date, setDate] = useState(savedDate);
  const [note, setNote] = useState(savedNote);
  const [saving, setSaving] = useState(false);

  const dirty = date !== savedDate || note !== savedNote;
  const overdue = Boolean(savedDate) && savedDate < todayIso() && !dirty;

  const save = async (nextDate: string, nextNote: string) => {
    if (!sku.product_id) return;
    setSaving(true);
    const { error } = await supabase.rpc("set_merch_arrival", {
      p_product_id: sku.product_id,
      // The generated type is non-nullable, but a null date clears the arrival.
      p_expected_arrival: (nextDate || null) as unknown as string,
      p_note: nextNote.trim() || undefined,
    });
    setSaving(false);
    if (error) {
      toast({ title: "Could not save arrival date", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: nextDate ? `Arrival set to ${formatArrival(nextDate)}` : "Arrival date cleared", description: sku.name ?? undefined });
    await onSaved();
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={`arrival-${sku.product_id}`} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <CalendarClock className="h-3.5 w-3.5" /> Expected arrival <span className="font-normal">(optional)</span>
        {overdue && <Badge className={`ml-1 ${toneClass.bad}`}>Overdue</Badge>}
      </Label>
      <div className="flex gap-2">
        <Input
          id={`arrival-${sku.product_id}`}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-9 min-w-0 flex-1"
        />
        {date && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={() => {
              setDate("");
              setNote("");
              if (savedDate || savedNote) void save("", "");
            }}
            disabled={saving}
            aria-label={`Clear arrival date for ${sku.name}`}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Note, e.g. printing in progress"
        maxLength={300}
        className="h-9"
        aria-label={`Arrival note for ${sku.name}`}
      />
      {dirty && (
        <Button size="sm" onClick={() => save(date, note)} disabled={saving} className="gap-1.5">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Save date
        </Button>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* "Stock arrived": add units to a size.                                 */
/* ------------------------------------------------------------------ */

const ReceiveStockForm: React.FC<{
  product: ProductWithVariants;
  onOpenChange: (open: boolean) => void;
  onDone: () => Promise<void>;
}> = ({ product, onOpenChange, onDone }) => {
  const { toast } = useToast();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const variants = product.merch_variants.filter((variant) => variant.is_active);
  const entries = variants
    .map((variant) => ({ variant, quantity: Number.parseInt(quantities[variant.id] ?? "", 10) }))
    .filter((entry) => Number.isInteger(entry.quantity) && entry.quantity > 0);

  const save = async () => {
    if (!entries.length) return;
    setSaving(true);
    try {
      for (const { variant, quantity } of entries) {
        const { error } = await supabase.rpc("receive_merch_stock", { p_variant_id: variant.id, p_quantity: quantity });
        if (error) throw error;
      }
      const units = entries.reduce((sum, entry) => sum + entry.quantity, 0);
      toast({ title: `Recorded ${units} ${units === 1 ? "unit" : "units"}` });
      onOpenChange(false);
      await onDone();
    } catch (error) {
      toast({ title: "Could not record stock", description: errorMessage(error), variant: "destructive" });
      await onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Receive stock</DialogTitle>
        <DialogDescription>
          {product.name}: enter the units that arrived. They go straight on sale.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        {variants.map((variant) => (
          <div key={variant.id} className="flex items-center justify-between gap-3">
            <Label htmlFor={`recv-${variant.id}`} className="min-w-0">
              <span className="block truncate font-medium">{variant.label}</span>
              <span className="text-xs font-normal text-muted-foreground">On hand: {variant.stock}</span>
            </Label>
            <Input
              id={`recv-${variant.id}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={100000}
              placeholder="0"
              value={quantities[variant.id] ?? ""}
              onChange={(event) => setQuantities((current) => ({ ...current, [variant.id]: event.target.value }))}
              className="w-24"
            />
          </div>
        ))}
        {variants.length === 0 && <p className="text-sm text-muted-foreground">This product has no active variants.</p>}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || entries.length === 0} className="gap-1.5">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Add to stock
        </Button>
      </DialogFooter>
    </>
  );
};

/** The form lives inside the dialog content, which unmounts on close, so it starts fresh each time. */
const ReceiveStockDialog: React.FC<{
  product: ProductWithVariants | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => Promise<void>;
}> = ({ product, open, onOpenChange, onDone }) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-md">
      {product && <ReceiveStockForm key={product.id} product={product} onOpenChange={onOpenChange} onDone={onDone} />}
    </DialogContent>
  </Dialog>
);

/* ------------------------------------------------------------------ */

const Metric: React.FC<{ label: string; value: number; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="min-w-0">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={`text-lg font-bold tnum ${highlight ? "text-primary" : ""}`}>{value}</p>
  </div>
);

const SkuOverview: React.FC<SkuOverviewProps> = ({ skus, products, role, toVerify, onChanged }) => {
  const { toast } = useToast();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ProductWithVariants | null>(null);
  const [receiving, setReceiving] = useState<ProductWithVariants | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [interestFor, setInterestFor] = useState<{ id: string; name: string } | null>(null);

  const productsById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);

  const totals = useMemo(
    () => ({
      active: skus.filter((sku) => sku.is_active).length,
      onHand: skus.reduce((sum, sku) => sum + (sku.on_hand ?? 0), 0),
      interested: skus.reduce((sum, sku) => sum + (sku.interested ?? 0), 0),
    }),
    [skus],
  );

  const openEditor = (product: ProductWithVariants | null) => {
    setEditing(product);
    setEditorOpen(true);
  };

  const toggleActive = async (sku: MerchSku, checked: boolean) => {
    if (!sku.product_id) return;
    setTogglingId(sku.product_id);
    const { error } = await supabase.from("merch_products").update({ is_active: checked }).eq("id", sku.product_id);
    setTogglingId(null);
    if (error) {
      toast({ title: "Could not update product", description: error.message, variant: "destructive" });
      return;
    }
    await onChanged();
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "SKUs", value: skus.length, hint: `${totals.active} visible in the shop` },
          { label: "Units on hand", value: totals.onHand, hint: "across all sizes and colours" },
          { label: "People interested", value: totals.interested, hint: "asked for sold-out items" },
          { label: "Payments to verify", value: toVerify, hint: "see the Merch Orders tab" },
        ].map((card) => (
          <Card key={card.label}>
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="mt-1 text-3xl font-bold tnum">{card.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {role === "admin" && (
        <div className="flex justify-end">
          <Button onClick={() => openEditor(null)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>
      )}

      {skus.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center gap-3 px-6 py-14 text-center">
            <PackagePlus className="h-10 w-10 text-muted-foreground" />
            <h2 className="font-display text-xl font-bold">No merch yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              {role === "admin"
                ? "Add your first product with photos, sizes and stock."
                : "An administrator needs to add the first product."}
            </p>
            {role === "admin" && (
              <Button onClick={() => openEditor(null)} className="gap-1.5">
                <Plus className="h-4 w-4" /> Add product
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {skus.map((sku) => {
            const status = skuStatus(sku);
            const chips = parseVariantChips(sku.variants);
            const product = sku.product_id ? productsById.get(sku.product_id) ?? null : null;
            return (
              <Card key={sku.product_id}>
                <CardContent className="grid gap-5 p-4 lg:grid-cols-[minmax(230px,1.2fr)_minmax(160px,0.9fr)_minmax(280px,1.3fr)_minmax(240px,1.1fr)_auto] lg:items-center">
                  {/* Product */}
                  <div className="flex min-w-0 items-center gap-3">
                    {sku.cover_path ? (
                      <img
                        src={merchImageUrl(sku.cover_path)}
                        alt=""
                        loading="lazy"
                        className="h-16 w-16 shrink-0 rounded-xl border border-border object-cover"
                      />
                    ) : (
                      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-dashed border-border bg-muted text-muted-foreground" aria-label="No photo">
                        <ImageOff className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{sku.name}</p>
                      <p className="text-sm text-muted-foreground tnum">
                        {money(sku.base_price)}
                      </p>
                      <Badge className={`mt-1.5 ${toneClass[status.tone]}`}>{status.label}</Badge>
                    </div>
                  </div>

                  {/* Variants rolled up */}
                  <div>
                    <p className="mb-1.5 text-xs text-muted-foreground">Variants</p>
                    <div className="flex flex-wrap gap-1.5">
                      {chips.length === 0 && <span className="text-sm text-muted-foreground">None</span>}
                      {chips.map((chip) => (
                        <span
                          key={chip.id}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium tnum ${
                            !chip.is_active
                              ? "border-dashed text-muted-foreground line-through"
                              : chip.stock === 0
                                ? toneClass.bad
                                : "border-border bg-background"
                          }`}
                        >
                          {chip.label} · {chip.stock}
                          {chip.interest > 0 && <span className="ml-1 font-normal">· {chip.interest} interested</span>}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-4 gap-2">
                    <Metric label="On hand" value={sku.on_hand ?? 0} highlight />
                    <Metric label="Reserved" value={sku.reserved ?? 0} />
                    <Metric label="Sold" value={sku.sold ?? 0} />
                    {(sku.interested ?? 0) > 0 && sku.product_id ? (
                      <button
                        type="button"
                        onClick={() => setInterestFor({ id: sku.product_id as string, name: sku.name ?? "this product" })}
                        className="min-w-0 rounded-md text-left underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`${sku.interested} interested in ${sku.name}. View the list`}
                      >
                        <p className="text-xs text-muted-foreground">Interested</p>
                        <p className="text-lg font-bold tnum text-primary">{sku.interested}</p>
                      </button>
                    ) : (
                      <Metric label="Interested" value={0} />
                    )}
                  </div>

                  {/* Keyed by the saved values so the inputs reset when the server copy changes. */}
                  <ArrivalControl key={`${sku.product_id}:${sku.expected_arrival ?? ""}:${sku.arrival_note ?? ""}`} sku={sku} onSaved={onChanged} />

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setReceiving(product)} disabled={!product}>
                      <PackagePlus className="h-3.5 w-3.5" /> Receive stock
                    </Button>
                    {role === "admin" && (
                      <>
                        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openEditor(product)} disabled={!product}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Switch
                            checked={Boolean(sku.is_active)}
                            onCheckedChange={(checked) => toggleActive(sku, checked)}
                            disabled={togglingId === sku.product_id}
                            aria-label={`${sku.is_active ? "Hide" : "Show"} ${sku.name} in the shop`}
                          />
                          Visible
                        </label>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <InterestDialog product={interestFor} role={role} onOpenChange={(open) => !open && setInterestFor(null)} onChanged={onChanged} />

      <ReceiveStockDialog
        product={receiving}
        open={receiving !== null}
        onOpenChange={(open) => {
          if (!open) setReceiving(null);
        }}
        onDone={onChanged}
      />

      {role === "admin" && (
        <ProductEditor
          open={editorOpen}
          product={editing}
          onOpenChange={setEditorOpen}
          onSaved={onChanged}
          nextSortOrder={products.length ? Math.max(...products.map((product) => product.sort_order)) + 1 : 1}
        />
      )}
    </div>
  );
};

export default SkuOverview;
