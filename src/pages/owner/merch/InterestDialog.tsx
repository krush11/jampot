import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Loader2, MessageCircle, Phone, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface InterestDialogProps {
  product: { id: string; name: string } | null;
  role: "admin" | "staff";
  onOpenChange: (open: boolean) => void;
  onChanged: () => Promise<void>;
}

interface InterestRow {
  id: string;
  name: string | null;
  mobile: string;
  created_at: string;
  merch_variants: { label: string } | null;
}

/** Interest numbers are stored as 10 digits; add the Indian country code for dialling. */
const dial = (mobile: string) => (mobile.length === 10 ? `91${mobile}` : mobile);

const InterestDialog: React.FC<InterestDialogProps> = ({ product, role, onOpenChange, onChanged }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [removingId, setRemovingId] = useState<string | null>(null);
  const key = ["merch-interest", product?.id] as const;

  const { data, isLoading, isError } = useQuery({
    queryKey: key,
    enabled: product !== null,
    queryFn: async (): Promise<InterestRow[]> => {
      const { data: rows, error } = await supabase
        .from("merch_interest")
        .select("id, name, mobile, created_at, merch_variants(label)")
        .eq("product_id", product!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (rows ?? []) as unknown as InterestRow[];
    },
  });

  const bySize = useMemo(() => {
    const counts = new Map<string, number>();
    (data ?? []).forEach((row) => {
      const label = row.merch_variants?.label ?? "Removed size";
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);

  const people = useMemo(() => new Set((data ?? []).map((row) => row.mobile)).size, [data]);

  const remove = async (row: InterestRow) => {
    setRemovingId(row.id);
    const { error } = await supabase.from("merch_interest").delete().eq("id", row.id);
    setRemovingId(null);
    if (error) {
      toast({ title: "Could not remove", description: error.message, variant: "destructive" });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: key });
    await onChanged();
  };

  return (
    <Dialog open={product !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Interest in {product?.name}</DialogTitle>
          <DialogDescription>
            {isLoading ? "Loading…" : `${people} ${people === 1 ? "person" : "people"} asked to be told when sold-out sizes come back.`}
          </DialogDescription>
        </DialogHeader>

        {isLoading && (
          <div className="grid place-items-center py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" />
          </div>
        )}
        {isError && <p className="text-sm text-destructive">Couldn't load the list. Close this and try again.</p>}

        {data && data.length > 0 && (
          <>
            <ul className="flex flex-wrap gap-2" aria-label="Interest by size">
              {bySize.map(([label, count]) => (
                <li key={label} className="rounded-full border border-border bg-card px-3 py-1 text-sm">
                  <strong>{label}</strong> <span className="tnum text-muted-foreground">· {count}</span>
                </li>
              ))}
            </ul>

            <ul className="divide-y rounded-xl border">
              {data.map((row) => (
                <li key={row.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {row.name || "No name"} <span className="font-normal text-muted-foreground">· {row.merch_variants?.label ?? "Removed size"}</span>
                    </p>
                    <p className="text-xs text-muted-foreground tnum">
                      {row.mobile} · {format(parseISO(row.created_at), "dd MMM, HH:mm")}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0">
                    <a href={`tel:+${dial(row.mobile)}`} aria-label={`Call ${row.name || row.mobile}`}>
                      <Phone className="h-4 w-4" />
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0">
                    <a href={`https://wa.me/${dial(row.mobile)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${row.name || row.mobile}`}>
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </Button>
                  {role === "admin" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => remove(row)}
                      disabled={removingId === row.id}
                      aria-label={`Remove ${row.name || row.mobile} from the list`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        {data && data.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nobody has shown interest yet.</p>}
      </DialogContent>
    </Dialog>
  );
};

export default InterestDialog;
