import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ProductWithVariants } from "@/lib/merch";

export const MERCH_PRODUCTS_KEY = ["merch-products"] as const;

/** Active products with their variants. Row level security hides everything else. */
export const useMerchProducts = () =>
  useQuery({
    queryKey: MERCH_PRODUCTS_KEY,
    staleTime: 15_000,
    queryFn: async (): Promise<ProductWithVariants[]> => {
      const { data, error } = await supabase
        .from("merch_products")
        .select("*, merch_variants(*)")
        .eq("is_active", true)
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return (data ?? []).map((product) => ({
        ...product,
        merch_variants: [...(product.merch_variants ?? [])].sort(
          (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label),
        ),
      }));
    },
  });
