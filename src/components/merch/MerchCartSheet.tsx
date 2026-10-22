import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { CalendarClock, CheckCircle2, Clock, Loader2, Minus, Plus, ShoppingBag, Smartphone, Store, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMerchCart } from "@/context/MerchCartContext";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { useToast } from "@/hooks/use-toast";
import { MERCH_PRODUCTS_KEY } from "@/hooks/useMerchProducts";
import { supabase } from "@/integrations/supabase/client";
import { formatArrival, merchImageUrl, money, orderCode } from "@/lib/merch";
import { formatCountdown } from "@/lib/merchShop";
import { buildUpiLink, CAFE_UPI_ID, IS_UPI_CONFIGURED, isMobileDevice } from "@/lib/payment";

interface Confirmation {
  code: string;
  hasPreorder: boolean;
  arrival: string | null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MerchCartSheet: React.FC = () => {
  const cart = useMerchCart();
  const { user, profile } = useCustomerAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Only what the customer typed is stored; saved profile details fill the rest.
  const [edits, setEdits] = useState<{ name?: string; mobile?: string; email?: string; note?: string }>({});
  const details = {
    name: edits.name ?? profile?.full_name ?? "",
    mobile: edits.mobile ?? profile?.mobile ?? "",
    email: edits.email ?? profile?.email ?? user?.email ?? "",
    note: edits.note ?? "",
  };
  const [showErrors, setShowErrors] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [utr, setUtr] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const { pending } = cart;
  useEffect(() => {
    if (!pending || !cart.isOpen) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending, cart.isOpen]);

  const mobileDigits = details.mobile.replace(/\D/g, "");
  const nameValid = details.name.trim().length >= 2;
  const mobileValid = mobileDigits.length >= 10 && mobileDigits.length <= 13;
  const emailValid = details.email.trim() === "" || EMAIL_PATTERN.test(details.email.trim());
  const utrValid = utr.trim() === "" || /^\d{12}$/.test(utr.trim());

  const msLeft = pending ? Date.parse(pending.reservedUntil) - now : 0;
  const expired = Boolean(pending) && msLeft <= 0;

  const handleOpenChange = (open: boolean) => {
    cart.setOpen(open);
    if (!open) setConfirmation(null);
  };

  const reserve = async () => {
    if (!nameValid || !mobileValid || !emailValid) {
      setShowErrors(true);
      toast({ title: "Check your details", description: "Please add your name and a valid mobile number.", variant: "destructive" });
      return;
    }

    setReserving(true);
    try {
      const { data, error } = await supabase.rpc("place_merch_order", {
        p_customer_name: details.name.trim(),
        p_customer_mobile: details.mobile.trim(),
        // The generated types say string, but the function accepts null for "none".
        p_customer_email: (details.email.trim() || null) as unknown as string,
        p_customer_note: (details.note.trim() || null) as unknown as string,
        p_items: cart.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
      });
      if (error) throw error;
      const placed = data?.[0];
      if (!placed) throw new Error("We couldn't confirm your reservation. Please try again.");

      const arrivals = cart.items.filter((item) => item.isPreorder && item.expectedArrival).map((item) => item.expectedArrival as string);
      cart.setPending({
        orderId: placed.order_id,
        mobile: details.mobile.trim(),
        name: details.name.trim(),
        total: Number(placed.total_amount),
        reservedUntil: placed.reserved_until,
        hasPreorder: placed.has_preorder,
        // Dates are YYYY-MM-DD, so the latest one sorts last.
        arrival: arrivals.length ? [...arrivals].sort()[arrivals.length - 1] : null,
      });
      cart.clear();
      setNow(Date.now());
      setUtr("");
      setShowErrors(false);
      void queryClient.invalidateQueries({ queryKey: MERCH_PRODUCTS_KEY });
    } catch (error) {
      toast({
        title: "Couldn't reserve your order",
        description: error instanceof Error ? error.message : "Please try again in a moment.",
        variant: "destructive",
      });
      // Stock may have changed under us; refresh what the shop shows.
      void queryClient.invalidateQueries({ queryKey: MERCH_PRODUCTS_KEY });
    } finally {
      setReserving(false);
    }
  };

  const confirmPayment = async () => {
    if (!pending) return;
    if (!utrValid) {
      toast({ title: "Check the UPI reference", description: "It should be the 12 digits shown in your UPI app, or leave it blank.", variant: "destructive" });
      return;
    }

    setConfirming(true);
    try {
      const { error } = await supabase.rpc("submit_merch_payment", {
        p_order_id: pending.orderId,
        p_mobile: pending.mobile,
        p_payment_ref: utr.trim() || undefined,
      });
      if (error) throw error;
      setConfirmation({ code: orderCode(pending.orderId), hasPreorder: pending.hasPreorder, arrival: pending.arrival });
      cart.setPending(null);
      setUtr("");
      void queryClient.invalidateQueries({ queryKey: MERCH_PRODUCTS_KEY });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      toast({ title: "Couldn't confirm your payment", description: message, variant: "destructive" });
      if (/no longer open/i.test(message)) cart.setPending(null);
    } finally {
      setConfirming(false);
    }
  };

  const upiNote = pending ? `Jampot ${orderCode(pending.orderId)}` : "Jampot merch";
  const upiLink = pending && IS_UPI_CONFIGURED ? buildUpiLink({ amount: pending.total, note: upiNote }) : "";

  const stage: "done" | "pay" | "details" = confirmation ? "done" : pending ? "pay" : "details";

  return (
    <Sheet open={cart.isOpen} onOpenChange={handleOpenChange}>
      <SheetContent className="flex w-full flex-col p-0 sm:max-w-lg">
        <div className="border-b p-6">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" />
              {stage === "pay" ? "Complete payment" : stage === "done" ? "Order received" : "Your merch cart"}
            </SheetTitle>
            <SheetDescription className="sr-only">Review your merch, reserve it and pay by UPI.</SheetDescription>
          </SheetHeader>
        </div>

        {/* ---------------------------- details ---------------------------- */}
        {stage === "details" && (
          <>
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {cart.items.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <ShoppingBag className="mx-auto mb-4 h-12 w-12 opacity-50" />
                  <p>Your cart is empty.</p>
                  <Button asChild variant="outline" className="mt-5 rounded-full" onClick={() => cart.setOpen(false)}>
                    <Link to="/merch">Browse merch</Link>
                  </Button>
                </div>
              ) : (
                <>
                  <ul className="space-y-3">
                    {cart.items.map((item) => (
                      <li key={item.variantId} className="flex gap-3 rounded-xl border bg-card p-3">
                        {item.imagePath ? (
                          <img src={merchImageUrl(item.imagePath)} alt="" className="h-20 w-16 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="grid h-20 w-16 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
                            <ShoppingBag className="h-5 w-5" />
                          </div>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <p className="truncate text-sm font-semibold">{item.productName}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.variantLabel}
                              {item.isPreorder ? (item.expectedArrival ? ` · Pre-order, arrives ${formatArrival(item.expectedArrival)}` : " · Pre-order") : ""}
                            </p>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="inline-flex items-center rounded-full border">
                              <button type="button" onClick={() => cart.setQuantity(item.variantId, item.quantity - 1)} className="grid h-9 w-9 place-items-center rounded-full" aria-label={`Decrease ${item.productName} ${item.variantLabel}`}>
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-6 text-center text-sm font-semibold tnum">{item.quantity}</span>
                              <button type="button" onClick={() => cart.setQuantity(item.variantId, item.quantity + 1)} disabled={item.quantity >= item.maxQuantity} className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-40" aria-label={`Increase ${item.productName} ${item.variantLabel}`}>
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="text-sm font-bold tnum">{money(item.unitPrice * item.quantity)}</span>
                          </div>
                        </div>
                        <button type="button" onClick={() => cart.removeItem(item.variantId)} className="grid h-9 w-9 shrink-0 place-items-center self-start rounded-full text-muted-foreground hover:text-destructive" aria-label={`Remove ${item.productName} ${item.variantLabel}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>

                  <p className="flex gap-2.5 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                    <Store className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Pickup at Café Jampot.{" "}
                      {cart.hasPreorder
                        ? "Pre-order items are ready once they arrive; you pay for everything now."
                        : "We'll hold your items for 30 minutes while you pay."}
                    </span>
                  </p>

                  <div className="space-y-4 border-t pt-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="merch-name">Name</Label>
                      <Input id="merch-name" autoComplete="name" placeholder="Your name" value={details.name} aria-invalid={showErrors && !nameValid} aria-describedby={showErrors && !nameValid ? "merch-name-error" : undefined} onChange={(e) => setEdits({ ...edits, name: e.target.value })} />
                      {showErrors && !nameValid && <p id="merch-name-error" className="text-xs text-destructive">Please enter your name.</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="merch-mobile">Mobile number</Label>
                      <Input id="merch-mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile number" maxLength={16} value={details.mobile} aria-invalid={(showErrors || mobileDigits.length >= 10) && !mobileValid} aria-describedby={(showErrors || mobileDigits.length >= 10) && !mobileValid ? "merch-mobile-error" : undefined} onChange={(e) => setEdits({ ...edits, mobile: e.target.value.replace(/[^\d+\s-]/g, "") })} />
                      {(showErrors || mobileDigits.length >= 10) && !mobileValid && <p id="merch-mobile-error" className="text-xs text-destructive">Enter a valid mobile number (10 digits).</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="merch-email">
                        Email <span className="font-normal text-muted-foreground">(optional)</span>
                      </Label>
                      <Input id="merch-email" type="email" autoComplete="email" placeholder="you@example.com" value={details.email} aria-invalid={showErrors && !emailValid} aria-describedby={showErrors && !emailValid ? "merch-email-error" : undefined} onChange={(e) => setEdits({ ...edits, email: e.target.value })} />
                      {showErrors && !emailValid && <p id="merch-email-error" className="text-xs text-destructive">That email address doesn't look right.</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="merch-note">
                        Note <span className="font-normal text-muted-foreground">(optional)</span>
                      </Label>
                      <Input id="merch-note" placeholder="Anything we should know?" maxLength={500} value={details.note} onChange={(e) => setEdits({ ...edits, note: e.target.value })} />
                    </div>
                  </div>
                </>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="space-y-2 border-t bg-card p-6">
                <div className="flex items-baseline justify-between text-xl font-bold tnum">
                  <span>Total</span>
                  <span className="text-primary">{money(cart.totalPrice)}</span>
                </div>
                <p className="text-xs text-muted-foreground">Includes GST. Pickup is free.</p>
                <Button onClick={reserve} disabled={reserving} className="mt-1 h-12 w-full rounded-full text-base font-bold">
                  {reserving ? <Loader2 className="h-5 w-5 animate-spin" /> : `Reserve & pay ${money(cart.totalPrice)}`}
                </Button>
              </div>
            )}
          </>
        )}

        {/* ------------------------------ pay ------------------------------ */}
        {stage === "pay" && pending && (
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                Order <strong className="tnum">#{orderCode(pending.orderId)}</strong>
              </p>
              <p className="text-4xl font-bold text-primary tnum">{money(pending.total)}</p>
              {IS_UPI_CONFIGURED && <p className="mt-1 text-xs text-muted-foreground">to {CAFE_UPI_ID}</p>}
              {expired ? null : (
                <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm tnum" role="timer" aria-live="off">
                  <Clock className="h-4 w-4" /> Reserved for {formatCountdown(msLeft)}
                </p>
              )}
            </div>

            {expired ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                <p>
                  <strong>Your reservation expired.</strong> The items have gone back on the shelf. If you've already paid, please show your order code <strong>#{orderCode(pending.orderId)}</strong> at the café.
                </p>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-full"
                  onClick={() => {
                    cart.setPending(null);
                    cart.setOpen(false);
                  }}
                >
                  <Link to="/merch">Back to merch</Link>
                </Button>
              </div>
            ) : (
              <>
                {pending.hasPreorder && (
                  <p className="flex gap-2.5 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      This includes pre-order items{pending.arrival ? `, expected around ${formatArrival(pending.arrival)}` : ""}. We'll have everything ready together at the café.
                    </span>
                  </p>
                )}

                {!IS_UPI_CONFIGURED ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    UPI isn't set up right now. Please contact the café with your order code <strong>#{orderCode(pending.orderId)}</strong> to pay.
                  </div>
                ) : isMobileDevice() ? (
                  <Button onClick={() => { window.location.href = upiLink; }} className="h-12 w-full gap-2 rounded-full text-base font-bold">
                    <Smartphone className="h-5 w-5" /> Pay {money(pending.total)} via UPI
                  </Button>
                ) : (
                  <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-5">
                    <p className="text-sm font-medium">Scan with any UPI app</p>
                    <div className="rounded-lg bg-white p-3">
                      <QRCodeSVG value={upiLink} size={180} />
                    </div>
                    <p className="text-center text-xs text-muted-foreground">Open GPay, PhonePe or Paytm and scan to pay. The order code is added as a note.</p>
                  </div>
                )}

                {IS_UPI_CONFIGURED && (
                  <>
                    <div className="space-y-1.5 rounded-xl border bg-muted/30 p-3">
                      <Label htmlFor="merch-utr">
                        UPI reference no. <span className="font-normal text-muted-foreground">(optional)</span>
                      </Label>
                      <Input id="merch-utr" inputMode="numeric" maxLength={12} placeholder="12-digit ref from your app" value={utr} aria-invalid={!utrValid} aria-describedby="merch-utr-hint" onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))} />
                      <p id="merch-utr-hint" className="text-xs text-muted-foreground">Helps us match your payment faster.</p>
                    </div>
                    <Button onClick={confirmPayment} disabled={confirming} className="h-12 w-full gap-2 rounded-full text-base font-bold">
                      {confirming ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />} I've paid
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">Only tap this after your payment goes through. We'll check it before handing anything over.</p>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* ------------------------------ done ----------------------------- */}
        {stage === "done" && confirmation && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <CheckCircle2 className="h-20 w-20 text-primary" />
            <h2 className="font-display text-3xl font-bold">Order received!</h2>
            <p className="text-lg">
              Your code is <strong className="tnum">#{confirmation.code}</strong>
            </p>
            <p className="max-w-sm text-muted-foreground">
              {confirmation.hasPreorder
                ? confirmation.arrival
                  ? `We'll confirm your payment. Your pre-order is expected around ${formatArrival(confirmation.arrival)}, and we'll have it ready at Café Jampot.`
                  : "We'll confirm your payment. Your pre-order is made to order, and we'll have it ready at Café Jampot as soon as it's here."
                :"We'll confirm your payment and have it ready at Café Jampot. Show this code at the counter."}
            </p>
            <Button className="mt-2 rounded-full px-8" onClick={() => handleOpenChange(false)}>
              Keep shopping
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default MerchCartSheet;
