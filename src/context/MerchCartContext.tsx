import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { MAX_PER_LINE } from "@/lib/merchShop";

export interface MerchCartItem {
  variantId: string;
  productId: string;
  slug: string;
  productName: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  /** Cap when the item was added (units in stock, or 10 for a pre-order); the server re-checks at checkout. */
  maxQuantity: number;
  isPreorder: boolean;
  expectedArrival: string | null;
  imagePath: string | null;
}

/** An order whose stock is on hold while the customer pays. Survives a refresh. */
export interface PendingMerchOrder {
  orderId: string;
  mobile: string;
  name: string;
  total: number;
  reservedUntil: string;
  hasPreorder: boolean;
  /** Latest promised arrival among its pre-order lines, if any. */
  arrival: string | null;
}

interface MerchCartValue {
  items: MerchCartItem[];
  addItem: (item: Omit<MerchCartItem, "quantity">, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clear: () => void;
  totalItems: number;
  totalPrice: number;
  hasPreorder: boolean;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  pending: PendingMerchOrder | null;
  setPending: (order: PendingMerchOrder | null) => void;
}

const STORAGE_KEY = "jampot_merch_cart_v1";
const PENDING_KEY = "jampot_merch_pending_v1";

const clamp = (quantity: number, max: number) => Math.max(1, Math.min(quantity, max, MAX_PER_LINE));

const isCartItem = (value: unknown): value is MerchCartItem => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.variantId === "string" &&
    typeof item.productId === "string" &&
    typeof item.slug === "string" &&
    typeof item.productName === "string" &&
    typeof item.variantLabel === "string" &&
    typeof item.unitPrice === "number" &&
    typeof item.quantity === "number" &&
    typeof item.maxQuantity === "number" &&
    typeof item.isPreorder === "boolean"
  );
};

const load = (): MerchCartItem[] => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isCartItem).slice(0, 20) : [];
  } catch {
    return [];
  }
};

const save = (items: MerchCartItem[]) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* private mode or blocked storage: the cart just won't persist */
  }
};

const loadPending = (): PendingMerchOrder | null => {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingMerchOrder>;
    if (
      typeof value.orderId !== "string" ||
      typeof value.mobile !== "string" ||
      typeof value.reservedUntil !== "string" ||
      Date.parse(value.reservedUntil) <= Date.now()
    ) {
      window.localStorage.removeItem(PENDING_KEY);
      return null;
    }
    return {
      orderId: value.orderId,
      mobile: value.mobile,
      name: typeof value.name === "string" ? value.name : "",
      total: Number(value.total) || 0,
      reservedUntil: value.reservedUntil,
      hasPreorder: Boolean(value.hasPreorder),
      arrival: typeof value.arrival === "string" ? value.arrival : null,
    };
  } catch {
    return null;
  }
};

const MerchCartContext = createContext<MerchCartValue | undefined>(undefined);

export const MerchCartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<MerchCartItem[]>(load);
  const [isOpen, setOpen] = useState(false);
  const [pending, setPendingState] = useState<PendingMerchOrder | null>(loadPending);

  const setPending = useCallback((order: PendingMerchOrder | null) => {
    setPendingState(order);
    try {
      if (order) window.localStorage.setItem(PENDING_KEY, JSON.stringify(order));
      else window.localStorage.removeItem(PENDING_KEY);
    } catch {
      /* storage unavailable: the pay screen just won't survive a refresh */
    }
  }, []);

  const update = useCallback((next: (current: MerchCartItem[]) => MerchCartItem[]) => {
    setItems((current) => {
      const updated = next(current);
      save(updated);
      return updated;
    });
  }, []);

  const addItem = useCallback<MerchCartValue["addItem"]>(
    (item, quantity = 1) =>
      update((current) => {
        const existing = current.find((line) => line.variantId === item.variantId);
        if (existing) {
          // Refresh price, cap and pre-order state from the latest product data.
          return current.map((line) =>
            line.variantId === item.variantId
              ? { ...line, ...item, quantity: clamp(line.quantity + quantity, item.maxQuantity) }
              : line,
          );
        }
        return [...current, { ...item, quantity: clamp(quantity, item.maxQuantity) }];
      }),
    [update],
  );

  const setQuantity = useCallback(
    (variantId: string, quantity: number) =>
      update((current) =>
        quantity <= 0
          ? current.filter((line) => line.variantId !== variantId)
          : current.map((line) => (line.variantId === variantId ? { ...line, quantity: clamp(quantity, line.maxQuantity) } : line)),
      ),
    [update],
  );

  const removeItem = useCallback(
    (variantId: string) => update((current) => current.filter((line) => line.variantId !== variantId)),
    [update],
  );

  const clear = useCallback(() => update(() => []), [update]);

  const value = useMemo<MerchCartValue>(
    () => ({
      items,
      addItem,
      setQuantity,
      removeItem,
      clear,
      totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
      hasPreorder: items.some((item) => item.isPreorder),
      isOpen,
      setOpen,
      pending,
      setPending,
    }),
    [items, addItem, setQuantity, removeItem, clear, isOpen, pending, setPending],
  );

  return <MerchCartContext.Provider value={value}>{children}</MerchCartContext.Provider>;
};

export const useMerchCart = (): MerchCartValue => {
  const context = useContext(MerchCartContext);
  if (!context) throw new Error("useMerchCart must be used within a MerchCartProvider");
  return context;
};
