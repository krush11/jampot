import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { MerchSku, OrderWithItems, ProductWithVariants } from "@/lib/merch";

/**
 * Loads everything the merch tabs of the owner console need, and keeps it
 * fresh: unpaid holds are expired before each read, and any change to a merch
 * order triggers a reload so new orders and payments show up live.
 */
export const useMerchData = (enabled: boolean) => {
  const { toast } = useToast();
  const [skus, setSkus] = useState<MerchSku[]>([]);
  const [products, setProducts] = useState<ProductWithVariants[]>([]);
  const [orders, setOrders] = useState<OrderWithItems[]>([]);

  const reload = useCallback(async () => {
    try {
      // Give back stock from unpaid holds that ran out of time before reading.
      await supabase.rpc("expire_stale_merch_orders");

      const [overview, productRows, orderRows] = await Promise.all([
        supabase.from("merch_sku_overview").select("*").order("name"),
        supabase.from("merch_products").select("*, merch_variants(*)").order("sort_order").order("name"),
        supabase
          .from("merch_orders")
          .select("*, merch_order_items(*)")
          .order("created_at", { ascending: false })
          .limit(300),
      ]);
      if (overview.error) throw overview.error;
      if (productRows.error) throw productRows.error;
      if (orderRows.error) throw orderRows.error;

      setSkus(overview.data ?? []);
      setProducts(
        (productRows.data ?? []).map((product) => ({
          ...product,
          merch_variants: [...(product.merch_variants ?? [])].sort(
            (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label),
          ),
        })),
      );
      setOrders((orderRows.data ?? []) as OrderWithItems[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      toast({ title: "Could not load merch", description: message, variant: "destructive" });
    }
  }, [toast]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [enabled, reload]);

  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel("owner-merch-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "merch_orders" }, () => {
        void reload();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, reload]);

  const toVerify = useMemo(
    () => orders.filter((order) => order.payment_status === "paid_unverified" && order.status !== "cancelled").length,
    [orders],
  );

  return { skus, products, orders, toVerify, reload };
};
