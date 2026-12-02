import React, { useCallback, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Star, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { isBundledImage, MAX_PHOTOS, MERCH_BUCKET, merchImageUrl, resizeImage, slugify, type ProductWithVariants } from "@/lib/merch";

interface VariantDraft {
  key: string;
  id?: string;
  label: string;
  priceOverride: string;
  stock: string;
  isActive: boolean;
}

interface Draft {
  id: string;
  name: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  basePrice: string;
  isActive: boolean;
  isCombo: boolean;
  expectedArrival: string;
  arrivalNote: string;
  images: string[];
  variants: VariantDraft[];
}

interface ProductEditorProps {
  open: boolean;
  product: ProductWithVariants | null;
  nextSortOrder: number;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}

const newKey = () => crypto.randomUUID();

const blankVariant = (label = ""): VariantDraft => ({
  key: newKey(),
  label,
  priceOverride: "",
  stock: "0",
  isActive: true,
});

const initialDraft = (product: ProductWithVariants | null): Draft => {
  if (!product) {
    return {
      id: crypto.randomUUID(),
      name: "",
      slug: "",
      slugTouched: false,
      description: "",
      basePrice: "",
      isActive: true,
      isCombo: false,
      expectedArrival: "",
      arrivalNote: "",
      images: [],
      variants: [blankVariant("Default")],
    };
  }
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    slugTouched: true,
    description: product.description ?? "",
    basePrice: String(product.base_price),
    isActive: product.is_active,
    isCombo: product.is_combo,
    expectedArrival: product.expected_arrival ?? "",
    arrivalNote: product.arrival_note ?? "",
    images: [...product.image_paths],
    variants: product.merch_variants.map((variant) => ({
      key: variant.id,
      id: variant.id,
      label: variant.label,
      priceOverride: variant.price_override === null ? "" : String(variant.price_override),
      stock: String(variant.stock),
      isActive: variant.is_active,
    })),
  };
};

const toInt = (value: string) => (/^\d+$/.test(value.trim()) ? Number.parseInt(value, 10) : Number.NaN);

const validate = (draft: Draft): string | null => {
  if (draft.name.trim().length < 2) return "Enter a product name (at least 2 characters).";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug)) return "The web address may only contain lowercase letters, numbers and hyphens.";
  const price = Number(draft.basePrice);
  if (draft.basePrice.trim() === "" || !Number.isFinite(price) || price < 0) return "Enter a valid base price.";

  const active = draft.variants.filter((variant) => variant.isActive);
  if (active.length === 0) return "Add at least one active size or variant.";

  const labels = new Set<string>();
  for (const variant of draft.variants) {
    const label = variant.label.trim();
    if (!label) return "Every variant needs a label, such as M or Black / L.";
    if (labels.has(label.toLowerCase())) return `The variant "${label}" appears twice.`;
    labels.add(label.toLowerCase());
    if (Number.isNaN(toInt(variant.stock))) return `Stock for "${label}" must be a whole number.`;
    if (variant.priceOverride.trim() !== "") {
      const override = Number(variant.priceOverride);
      if (!Number.isFinite(override) || override < 0) return `The price for "${label}" is not valid.`;
    }
  }

  return null;
};

const ProductEditorForm: React.FC<Omit<ProductEditorProps, "open">> = ({ product, nextSortOrder, onOpenChange, onSaved }) => {
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Saved variants taken out of the list; they're deleted for real when the product is saved.
  const [removedVariants, setRemovedVariants] = useState<VariantDraft[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  // Photos uploaded in this session; removed again if the editor is cancelled.
  const uploadedThisSession = useRef<string[]>([]);
  const saved = useRef(false);

  const update = useCallback((patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch })), []);

  const updateVariant = (key: string, patch: Partial<VariantDraft>) =>
    setDraft((current) => ({
      ...current,
      variants: current.variants.map((variant) => (variant.key === key ? { ...variant, ...patch } : variant)),
    }));

  const removeStored = async (allPaths: string[]) => {
    // Catalogue photos ship with the site; only uploaded ones live in storage.
    const paths = allPaths.filter((path) => !isBundledImage(path));
    if (!paths.length) return;
    const { error } = await supabase.storage.from(MERCH_BUCKET).remove(paths);
    if (error) console.error("Could not remove merch photos:", error);
  };

  const close = async (nextOpen: boolean) => {
    if (!nextOpen && !saved.current && uploadedThisSession.current.length) {
      await removeStored(uploadedThisSession.current);
      uploadedThisSession.current = [];
    }
    onOpenChange(nextOpen);
  };

  /* ---------------- photos ---------------- */

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_PHOTOS - draft.images.length;
    if (room <= 0) {
      toast({ title: `Up to ${MAX_PHOTOS} photos`, description: "Remove a photo to add another.", variant: "destructive" });
      return;
    }

    setUploading(true);
    const added: string[] = [];
    try {
      for (const file of Array.from(files).slice(0, room)) {
        try {
          const { blob, ext } = await resizeImage(file);
          const path = `${draft.id}/${crypto.randomUUID()}.${ext}`;
          const { error } = await supabase.storage
            .from(MERCH_BUCKET)
            .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
          if (error) throw error;
          added.push(path);
          uploadedThisSession.current.push(path);
        } catch (error) {
          toast({
            title: "Photo not added",
            description: error instanceof Error ? error.message : "Upload failed.",
            variant: "destructive",
          });
        }
      }
      if (files.length > room) {
        toast({ title: `Only ${room} more ${room === 1 ? "photo" : "photos"} fit`, description: `A product can have up to ${MAX_PHOTOS}.` });
      }
    } finally {
      if (added.length) setDraft((current) => ({ ...current, images: [...current.images, ...added] }));
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const moveImage = (index: number, delta: number) =>
    setDraft((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.images.length) return current;
      const images = [...current.images];
      [images[index], images[target]] = [images[target], images[index]];
      return { ...current, images };
    });

  const makeCover = (index: number) =>
    setDraft((current) => {
      const images = [...current.images];
      const [picked] = images.splice(index, 1);
      return { ...current, images: [picked, ...images] };
    });

  const removeImage = (index: number) =>
    setDraft((current) => ({ ...current, images: current.images.filter((_, i) => i !== index) }));

  /* ---------------- variants ---------------- */

  const addSizes = () =>
    setDraft((current) => {
      const have = new Set(current.variants.map((variant) => variant.label.trim().toLowerCase()));
      const missing = ["S", "M", "L", "XL"].filter((size) => !have.has(size.toLowerCase())).map((size) => blankVariant(size));
      // Replace an untouched placeholder row rather than leaving "Default" beside the sizes.
      const kept = current.variants.filter(
        (variant) => !(variant.id === undefined && variant.label === "Default" && variant.stock === "0"),
      );
      return { ...current, variants: [...kept, ...missing] };
    });

  const removeVariant = (variant: VariantDraft) => {
    setDraft((current) => ({ ...current, variants: current.variants.filter((item) => item.key !== variant.key) }));
    // A variant that was never saved has nothing to delete in the database.
    if (variant.id) setRemovedVariants((current) => [...current, variant]);
  };

  const undoRemoveVariant = (variant: VariantDraft) => {
    setRemovedVariants((current) => current.filter((item) => item.key !== variant.key));
    setDraft((current) => ({ ...current, variants: [...current.variants, variant] }));
  };

  /* ---------------- save / delete ---------------- */

  const save = async () => {
    const problem = validate(draft);
    if (problem) {
      toast({ title: "Check the product details", description: problem, variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const productRow = {
        slug: draft.slug,
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        base_price: Number(draft.basePrice),
        image_paths: draft.images,
        is_active: draft.isActive,
        is_combo: draft.isCombo,
        expected_arrival: draft.expectedArrival || null,
        arrival_note: draft.arrivalNote.trim() || null,
      };

      // Delete first: if a variant still has open orders the database refuses, and nothing else has changed yet.
      const removedIds = removedVariants.flatMap((variant) => (variant.id ? [variant.id] : []));
      if (removedIds.length) {
        const { error } = await supabase.from("merch_variants").delete().in("id", removedIds);
        if (error) throw error;
      }

      if (product) {
        const { error } = await supabase.from("merch_products").update(productRow).eq("id", draft.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("merch_products").insert({ ...productRow, id: draft.id, sort_order: nextSortOrder });
        if (error) throw error;
      }

      const variantRows = draft.variants.map((variant, index) => ({
        id: variant.id ?? crypto.randomUUID(),
        product_id: draft.id,
        label: variant.label.trim(),
        price_override: variant.priceOverride.trim() === "" ? null : Number(variant.priceOverride),
        stock: toInt(variant.stock),
        is_active: variant.isActive,
        sort_order: index,
      }));
      const { error: variantError } = await supabase.from("merch_variants").upsert(variantRows, { onConflict: "id" });
      if (variantError) throw variantError;

      saved.current = true;
      // Photos the admin removed are deleted from storage only after a successful save.
      const removed = (product?.image_paths ?? []).filter((path) => !draft.images.includes(path));
      await removeStored(removed);

      toast({ title: product ? "Product updated" : "Product added", description: draft.name.trim() });
      onOpenChange(false);
      await onSaved();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      toast({
        title: "Could not save product",
        description: message.includes("merch_products_slug_key") ? "That web address is already used by another product." : message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async () => {
    if (!product) return;
    setSaving(true);
    const { error } = await supabase.from("merch_products").delete().eq("id", product.id);
    if (error) {
      setSaving(false);
      toast({ title: "Could not delete product", description: error.message, variant: "destructive" });
      return;
    }
    saved.current = true;
    await removeStored(product.image_paths);
    setSaving(false);
    setConfirmDelete(false);
    toast({ title: "Product deleted", description: product.name });
    onOpenChange(false);
    await onSaved();
  };

  const busy = saving || uploading;

  return (
    <>
      <Dialog open onOpenChange={(next) => void close(next)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{product ? "Edit product" : "Add product"}</DialogTitle>
            <DialogDescription>
              Photos, price and sizes. Stock you enter here sets the count directly; use “Receive stock” when new units arrive.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Details */}
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="merch-name">Name</Label>
                <Input
                  id="merch-name"
                  value={draft.name}
                  maxLength={120}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                      slug: current.slugTouched ? current.slug : slugify(event.target.value),
                    }))
                  }
                  placeholder="Jampot Classic Tee"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merch-slug">Web address</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">/merch/</span>
                  <Input
                    id="merch-slug"
                    value={draft.slug}
                    maxLength={80}
                    onChange={(event) => update({ slug: slugify(event.target.value), slugTouched: true })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merch-price">Base price (₹, GST included)</Label>
                <Input
                  id="merch-price"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="1"
                  value={draft.basePrice}
                  onChange={(event) => update({ basePrice: event.target.value })}
                  placeholder="499"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="merch-description">Description</Label>
                <Textarea
                  id="merch-description"
                  value={draft.description}
                  maxLength={2000}
                  onChange={(event) => update({ description: event.target.value })}
                  placeholder="Material, fit, care…"
                />
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl border p-3">
                <span>
                  <span className="block text-sm font-medium">Visible in the shop</span>
                  <span className="text-xs text-muted-foreground">Hidden products can't be bought.</span>
                </span>
                <Switch checked={draft.isActive} onCheckedChange={(checked) => update({ isActive: checked })} />
              </label>
              <label className="flex items-center justify-between gap-3 rounded-xl border p-3">
                <span>
                  <span className="block text-sm font-medium">Combo</span>
                  <span className="text-xs text-muted-foreground">A set of items sold together. Shown in the shop's Combos section.</span>
                </span>
                <Switch checked={draft.isCombo} onCheckedChange={(checked) => update({ isCombo: checked })} />
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="merch-arrival">Expected back (optional, shown on sold-out items)</Label>
                <Input id="merch-arrival" type="date" value={draft.expectedArrival} onChange={(event) => update({ expectedArrival: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merch-arrival-note">Arrival note (staff only)</Label>
                <Input
                  id="merch-arrival-note"
                  value={draft.arrivalNote}
                  maxLength={300}
                  onChange={(event) => update({ arrivalNote: event.target.value })}
                  placeholder="Printing in progress"
                />
              </div>
            </section>

            {/* Photos */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">Photos</h3>
                  <p className="text-xs text-muted-foreground">
                    {draft.images.length} of {MAX_PHOTOS}. The first photo is the cover. Images are resized for fast loading.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => fileInput.current?.click()}
                  disabled={busy || draft.images.length >= MAX_PHOTOS}
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  Add photos
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  aria-label="Choose product photos"
                  onChange={(event) => void handleFiles(event.target.files)}
                />
              </div>

              {draft.images.length === 0 ? (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  disabled={busy}
                  className="grid w-full place-items-center gap-2 rounded-xl border border-dashed p-8 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  <ImagePlus className="h-6 w-6" />
                  Choose photos (JPEG, PNG or WebP)
                </button>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {draft.images.map((path, index) => (
                    <li key={path} className="space-y-1.5">
                      <div className="relative overflow-hidden rounded-xl border bg-muted">
                        <img src={merchImageUrl(path)} alt={`Product photo ${index + 1}`} className="aspect-[4/5] w-full object-cover" />
                        {index === 0 && (
                          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                            <Star className="h-3 w-3" /> Cover
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          className="absolute right-1.5 top-1.5 h-8 w-8"
                          onClick={() => removeImage(index)}
                          aria-label={`Remove photo ${index + 1}`}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveImage(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`}>
                          <ArrowLeft className="h-4 w-4" />
                        </Button>
                        {index !== 0 && (
                          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => makeCover(index)}>
                            Make cover
                          </Button>
                        )}
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveImage(index, 1)} disabled={index === draft.images.length - 1} aria-label={`Move photo ${index + 1} later`}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Variants */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Sizes &amp; variants</h3>
                  <p className="text-xs text-muted-foreground">Each one has its own stock. Leave the price blank to use the base price.</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={addSizes}>
                    Add S, M, L, XL
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setDraft((current) => ({ ...current, variants: [...current.variants, blankVariant()] }))}>
                    <Plus className="h-4 w-4" /> Variant
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="hidden grid-cols-[1.6fr_1fr_0.9fr_auto] gap-2 px-1 text-xs text-muted-foreground sm:grid">
                  <span>Label</span>
                  <span>Price (₹)</span>
                  <span>Stock</span>
                  <span className="w-24 text-center">Active / remove</span>
                </div>
                {draft.variants.map((variant, index) => (
                  <div
                    key={variant.key}
                    className={`grid grid-cols-2 items-end gap-2 rounded-xl border p-2.5 sm:grid-cols-[1.6fr_1fr_0.9fr_auto] sm:items-center ${variant.isActive ? "" : "opacity-60"}`}
                  >
                    <Input
                      aria-label={`Variant ${index + 1} label`}
                      value={variant.label}
                      maxLength={60}
                      onChange={(event) => updateVariant(variant.key, { label: event.target.value })}
                      placeholder="M or Black / L"
                      className="col-span-2 sm:col-span-1"
                    />
                    <Input
                      aria-label={`Variant ${index + 1} price`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={variant.priceOverride}
                      onChange={(event) => updateVariant(variant.key, { priceOverride: event.target.value })}
                      placeholder={draft.basePrice || "Base"}
                    />
                    <Input
                      aria-label={`Variant ${index + 1} stock`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={variant.stock}
                      onChange={(event) => updateVariant(variant.key, { stock: event.target.value })}
                    />
                    <div className="flex w-24 items-center justify-center gap-1">
                      {variant.id && (
                        <Switch
                          checked={variant.isActive}
                          onCheckedChange={(checked) => updateVariant(variant.key, { isActive: checked })}
                          aria-label={`Variant ${variant.label || index + 1} visible in the shop`}
                        />
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        onClick={() => removeVariant(variant)}
                        aria-label={`Delete variant ${variant.label || index + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              {removedVariants.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
                  <p className="mb-2 font-medium">
                    {removedVariants.length === 1 ? "1 variant" : `${removedVariants.length} variants`} will be deleted when you save:
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {removedVariants.map((variant) => (
                      <li key={variant.key} className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-background px-3 py-1">
                        <span className="font-medium">{variant.label || "Untitled"}</span>
                        <button type="button" className="min-h-8 rounded-full px-2 text-xs font-semibold text-primary underline-offset-2 hover:underline" onClick={() => undoRemoveVariant(variant)}>
                          Undo
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs">A variant with open orders can't be deleted; hide it with its switch instead.</p>
                </div>
              )}
            </section>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <div>
              {product && (
                <Button type="button" variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)} disabled={busy}>
                  <Trash2 className="h-4 w-4" /> Delete product
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => void close(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={save} disabled={busy} className="gap-1.5">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {product ? "Save changes" : "Add product"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{product?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the product, its sizes and its photos for good. Past orders keep their details. To just take it off the shop, switch off “Visible in the shop” instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={deleteProduct} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

/** Mounted only while open, so every opening starts from the product's current data (and a fresh id for new ones). */
const ProductEditor: React.FC<ProductEditorProps> = ({ open, ...rest }) => (open ? <ProductEditorForm {...rest} /> : null);

export default ProductEditor;
