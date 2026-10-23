import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { useToast } from "@/hooks/use-toast";
import { MERCH_PRODUCTS_KEY } from "@/hooks/useMerchProducts";
import { supabase } from "@/integrations/supabase/client";
import { isDefaultLabel } from "@/lib/merchShop";

const STORAGE_KEY = "jampot_merch_interest_v1";

interface InterestStore {
  mobile: string;
  name: string;
  shown: string[];
}

const loadStore = (): InterestStore => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<InterestStore>;
    return {
      mobile: typeof parsed.mobile === "string" ? parsed.mobile : "",
      name: typeof parsed.name === "string" ? parsed.name : "",
      shown: Array.isArray(parsed.shown) ? parsed.shown.filter((id): id is string => typeof id === "string") : [],
    };
  } catch {
    return { mobile: "", name: "", shown: [] };
  }
};

const saveStore = (store: InterestStore) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable: the form just won't remember the number */
  }
};

interface InterestFormProps {
  variantId: string;
  variantLabel: string;
  productName: string;
}

/** Shown instead of "Add to cart" when a size is sold out. */
const InterestForm: React.FC<InterestFormProps> = ({ variantId, variantLabel, productName }) => {
  const { profile } = useCustomerAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [store, setStore] = useState<InterestStore>(loadStore);
  const [edits, setEdits] = useState<{ name?: string; mobile?: string }>({});
  const [showError, setShowError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const name = edits.name ?? (store.name || profile?.full_name) ?? "";
  const mobile = edits.mobile ?? (store.mobile || profile?.mobile) ?? "";
  const digits = mobile.replace(/\D/g, "");
  const mobileValid = digits.length >= 10 && digits.length <= 13;
  const already = store.shown.includes(variantId);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mobileValid) {
      setShowError(true);
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.rpc("show_merch_interest", {
      p_variant_id: variantId,
      p_mobile: mobile.trim(),
      p_name: name.trim() || undefined,
    });
    setSubmitting(false);

    if (error) {
      toast({ title: "Couldn't save your interest", description: error.message, variant: "destructive" });
      // The size may have come back in stock; refresh what the page shows.
      void queryClient.invalidateQueries({ queryKey: MERCH_PRODUCTS_KEY });
      return;
    }

    const next: InterestStore = { mobile: mobile.trim(), name: name.trim(), shown: [...new Set([...store.shown, variantId])] };
    saveStore(next);
    setStore(next);
  };

  if (already) {
    return (
      <div className="mt-6 flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm" role="status">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <p>
          <strong>Thanks, we've noted your interest</strong> in {productName}{isDefaultLabel(variantLabel) ? "" : ` (${variantLabel})`}. It helps us decide what to bring back.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-4" noValidate>
      <div className="flex gap-3">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <h2 className="font-display text-lg font-bold leading-tight">Sold out. Want us to bring it back?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Let us know you're interested in {isDefaultLabel(variantLabel) ? "this" : `the ${variantLabel}`} and we'll count you in.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="interest-name">
            Name <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id="interest-name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setEdits({ ...edits, name: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="interest-mobile">Mobile number</Label>
          <Input
            id="interest-mobile"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={16}
            placeholder="10-digit mobile number"
            value={mobile}
            aria-invalid={showError && !mobileValid}
            aria-describedby={showError && !mobileValid ? "interest-mobile-error" : "interest-mobile-hint"}
            onChange={(e) => setEdits({ ...edits, mobile: e.target.value.replace(/[^\d+\s-]/g, "") })}
          />
          {showError && !mobileValid ? (
            <p id="interest-mobile-error" className="text-xs text-destructive">
              Enter a valid mobile number (10 digits).
            </p>
          ) : (
            <p id="interest-mobile-hint" className="text-xs text-muted-foreground">
              Used only to count you once and to reach you about this item.
            </p>
          )}
        </div>
      </div>

      <Button type="submit" disabled={submitting} className="h-12 w-full rounded-full text-base font-semibold">
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Show interest"}
      </Button>
    </form>
  );
};

export default InterestForm;
