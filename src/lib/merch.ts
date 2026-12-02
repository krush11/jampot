import { format, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json, Tables } from "@/integrations/supabase/types";
import { merchCode } from "@/lib/orderCode";

export type MerchProduct = Tables<"merch_products">;
export type MerchVariant = Tables<"merch_variants">;
export type MerchOrder = Tables<"merch_orders">;
export type MerchOrderItem = Tables<"merch_order_items">;
export type MerchSku = Database["public"]["Views"]["merch_sku_overview"]["Row"];

export type ProductWithVariants = MerchProduct & { merch_variants: MerchVariant[] };
export type OrderWithItems = MerchOrder & { merch_order_items: MerchOrderItem[] };

export interface SkuVariantChip {
  id: string;
  label: string;
  stock: number;
  is_active: boolean;
  /** People who asked to be told when this size is back. */
  interest: number;
}

export const MERCH_BUCKET = "merch";
export const MAX_PHOTOS = 10;
export const LOW_STOCK_THRESHOLD = 3;

export const money = (amount: number | string | null | undefined) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Merch order code, e.g. M-AB12CD34. */
export const orderCode = merchCode;

/** Photos shipped with the site (the catalogue's, e.g. "/merch/sipper.webp") rather than uploaded to storage. */
export const isBundledImage = (path: string) => path.startsWith("/");

export const merchImageUrl = (path: string) =>
  isBundledImage(path) ? path : supabase.storage.from(MERCH_BUCKET).getPublicUrl(path).data.publicUrl;

export const parseVariantChips = (json: Json | null): SkuVariantChip[] =>
  Array.isArray(json) ? (json as unknown as SkuVariantChip[]) : [];

/** "2026-11-15" -> "15 Nov 2026". Dates are stored without a time zone. */
export const formatArrival = (date: string | null | undefined) =>
  date ? format(parseISO(date), "d MMM yyyy") : "";

/** Today as YYYY-MM-DD in the viewer's local time, for comparing with `date` columns. */
export const todayIso = () => format(new Date(), "yyyy-MM-dd");

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export type SkuTone = "ok" | "warn" | "bad" | "muted";

export const toneClass: Record<SkuTone, string> = {
  ok: "bg-emerald-100 text-emerald-800 border-emerald-200",
  warn: "bg-amber-100 text-amber-800 border-amber-200",
  bad: "bg-red-100 text-red-800 border-red-200",
  muted: "bg-slate-100 text-slate-700 border-slate-200",
};

/** One badge per SKU, regardless of how many variants it has. */
export const skuStatus = (sku: MerchSku): { label: string; tone: SkuTone } => {
  const onHand = sku.on_hand ?? 0;
  const arrival = sku.expected_arrival;

  if (!sku.is_active) return { label: "Hidden", tone: "muted" };
  if (arrival && arrival < todayIso() && onHand === 0) return { label: "Arrival overdue", tone: "bad" };
  if (onHand === 0) return { label: "Sold out", tone: "bad" };
  if (onHand <= LOW_STOCK_THRESHOLD) return { label: "Low stock", tone: "warn" };
  return { label: "In stock", tone: "ok" };
};

/** Downscale to at most `maxSide` pixels and re-encode as WebP (JPEG if unsupported). */
export const resizeImage = async (file: File, maxSide = 1600): Promise<{ blob: Blob; ext: "webp" | "jpg" }> => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error(`${file.name}: only JPEG, PNG or WebP images are allowed`);
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error(`${file.name}: image is larger than 15 MB`);
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process the image in this browser");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("Could not process the image in this browser");
  return { blob: jpeg, ext: "jpg" };
};
