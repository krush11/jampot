import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Minus, ShoppingBag, Send, CheckCircle2, ArrowLeft,
  Smartphone, Loader2, Clock, Bike, Store, UtensilsCrossed,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CustomerLogin from "@/components/CustomerLogin";
import { useCart } from "@/context/CartContext";
import { useCustomerAuth } from "@/context/CustomerAuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { buildUpiLink, isMobileDevice, CAFE_UPI_ID, IS_UPI_CONFIGURED } from "@/lib/payment";
import { estimateOrder } from "@/lib/kitchen";
import { describeAddons } from "@/lib/addons";
import { foodCode } from "@/lib/orderCode";

type Stage = "details" | "pay";
type Mode = "pickup" | "dine_in" | "delivery";

const HOSTELS = ["Fr. Enright", "Nilima", "MTR", "St. Thomas", "NH (Girls)", "NH (Boys)"];
const DELIVERY_FEE = 20;
const GST_RATE = 0.05;

const MODES: { id: Mode; label: string; sub: string; icon: React.ElementType }[] = [
  { id: "pickup", label: "Pickup", sub: "~15 min", icon: Store },
  { id: "dine_in", label: "Dine-in", sub: "Self-service", icon: UtensilsCrossed },
  { id: "delivery", label: "Delivery", sub: `On campus · ₹${DELIVERY_FEE}`, icon: Bike },
];

const CartSheet: React.FC<{ isOpen: boolean; onClose: () => void; orderingOpen?: boolean }> = ({ isOpen, onClose, orderingOpen = true }) => {
  const { items, updateQuantity, clearCart, totalPrice: subtotal } = useCart();
  const { user, profile, refreshProfile } = useCustomerAuth();
  const { toast } = useToast();

  const [details, setDetails] = useState({ name: "", mobile: "", email: "", hostel: "", customHostel: "", note: "" });
  const [mode, setMode] = useState<Mode>("pickup");
  const [schedule, setSchedule] = useState<"asap" | "later">("asap");
  const [scheduledFor, setScheduledFor] = useState("");
  const [stage, setStage] = useState<Stage>("details");
  const [upiRef, setUpiRef] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [placedCode, setPlacedCode] = useState<string | null>(null);
  const [scheduleBase] = useState(() => Date.now());
  const [showErrors, setShowErrors] = useState(false);
  const successTimer = useRef<number>();

  const deliveryFee = mode === "delivery" ? DELIVERY_FEE : 0;
  const gst = Math.round(subtotal * GST_RATE);
  const finalTotal = subtotal + deliveryFee + gst;

  const eta = useMemo(
    () => estimateOrder(items.map((i) => ({ category: i.category, station: i.station, quantity: i.quantity }))),
    [items],
  );

  // Prefill saved details once a customer's profile loads.
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      setDetails((d) => {
        const next = { ...d };
        if (!next.email) next.email = profile?.email || user.email || "";
        if (!next.name && profile?.full_name) next.name = profile.full_name;
        if (!next.mobile && profile?.mobile) next.mobile = profile.mobile;
        if (!next.hostel && profile?.hostel) {
          if (HOSTELS.includes(profile.hostel)) next.hostel = profile.hostel;
          else { next.hostel = "Other"; next.customHostel = profile.hostel; }
        }
        return next;
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user, profile]);

  const hostelName = details.hostel === "Other" ? details.customHostel : details.hostel;
  const modeLabel = MODES.find((m) => m.id === mode)!.label;

  const minSchedule = useMemo(() => {
    const d = new Date(scheduleBase + 30 * 60 * 1000); // at least 30 min out
    d.setSeconds(0, 0);
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - tz).toISOString().slice(0, 16);
  }, [scheduleBase]);

  // The place_order function accepts 10-13 digits once punctuation is stripped.
  const mobileDigits = details.mobile.replace(/\D/g, "");
  const mobileValid = mobileDigits.length >= 10 && mobileDigits.length <= 13;
  const nameValid = details.name.trim().length > 0;

  const proceedToPay = () => {
    if (!nameValid || !mobileValid) {
      setShowErrors(true);
      toast({ title: "Check your details", description: "Please add your name and a valid mobile number.", variant: "destructive" });
      return;
    }
    if (mode === "delivery" && !hostelName.trim()) {
      toast({ title: "Where on campus?", description: "Pick your hostel for delivery.", variant: "destructive" });
      return;
    }
    if (schedule === "later" && (!scheduledFor || new Date(scheduledFor).getTime() < Date.now())) {
      toast({ title: "Pick a time", description: "Choose a valid time to schedule your order.", variant: "destructive" });
      return;
    }
    setStage("pay");
  };

  const upiLink = IS_UPI_CONFIGURED
    ? buildUpiLink({ amount: finalTotal, note: `Cafe Jampot - ${details.name || "guest"}` })
    : "";
  const openUpiApp = () => {
    if (!upiLink) return;
    window.location.href = upiLink;
  };

  const finishOrder = () => {
    window.clearTimeout(successTimer.current);
    clearCart();
    setShowSuccess(false);
    setIsSubmitting(false);
    setStage("details");
    setUpiRef("");
    setShowErrors(false);
    onClose();
  };

  const finalizeOrder = async (paymentMethod: "upi" | "counter") => {
    if (paymentMethod === "upi" && !IS_UPI_CONFIGURED) {
      toast({ title: "UPI unavailable", description: "Please choose pay at counter.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    const scheduledIso = schedule === "later" && scheduledFor ? new Date(scheduledFor).toISOString() : null;

    try {
      const { data, error } = await supabase.rpc("place_order", {
        p_customer_name: details.name.trim(),
        p_customer_mobile: details.mobile.trim(),
        p_customer_email: details.email.trim() || null,
        p_customer_note: details.note.trim() || null,
        p_hostel_name: mode === "delivery" ? hostelName.trim() : null,
        // Add-ons travel as ids only; the server adds their prices.
        p_items: items.map((item) => ({ id: item.id, variantId: item.variant?.id, quantity: item.quantity, addons: item.selectedAddons.map((addon) => addon.id) })),
        p_kitchen_eta: eta.etaMinutes,
        p_order_mode: mode,
        p_payment_method: paymentMethod,
        p_payment_ref: paymentMethod === "upi" && upiRef.trim() ? upiRef.trim() : null,
        p_scheduled_for: scheduledIso,
      });
      if (error) throw error;

      const placedOrder = data?.[0];
      if (!placedOrder) throw new Error("The order could not be confirmed");

      const lines = items.map((i) => `• ${i.name}${i.selectedAddons.length ? ` ${describeAddons(i.selectedAddons)}` : ""} x${i.quantity}`).join("\n");
      const whenLine = scheduledIso
        ? `🕑 Scheduled: ${new Date(scheduledIso).toLocaleString()}`
        : `🕑 ASAP · ~${eta.etaMinutes} min`;
      const message = [
        `🛒 *New Order #${foodCode(placedOrder.order_id)}*`, "",
        `*${modeLabel}*${mode === "delivery" ? ` → ${hostelName}` : ""}`,
        whenLine, "",
        `👤 ${details.name.trim()}`, `📱 ${details.mobile.trim()}`,
        details.note.trim() ? `📝 ${details.note.trim()}` : null, "",
        "*Order:*", lines, "",
        `Subtotal: ₹${placedOrder.subtotal}`,
        `GST (5%): ₹${placedOrder.gst}`,
        placedOrder.delivery_fee ? `Delivery: ₹${placedOrder.delivery_fee}` : null,
        `💰 *Total: ₹${placedOrder.total_amount}*`,
        paymentMethod === "upi" ? `💳 UPI submitted${upiRef.trim() ? ` (Ref: ${upiRef.trim()})` : " (verify in owner console)"}` : "💵 Pay at counter",
      ].filter(Boolean).join("\n");

      const whatsappNumber = (import.meta.env.VITE_OWNER_WHATSAPP || "918789512909").replace(/[^0-9]/g, "");
      window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");

      if (user) refreshProfile();
      setPlacedCode(foodCode(placedOrder.order_id));
      setShowSuccess(true);
      successTimer.current = window.setTimeout(finishOrder, 15000);
    } catch (err) {
      console.error("Database Error:", err);
      const description = err instanceof Error ? err.message : "Please try again in a moment.";
      toast({ title: "Order not placed", description, variant: "destructive" });
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-lg p-0 overflow-hidden flex flex-col">
        <AnimatePresence>
          {showSuccess && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-primary flex flex-col items-center justify-center text-primary-foreground p-6 text-center"
            >
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: 360 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
                <CheckCircle2 className="w-24 h-24 mb-4" />
              </motion.div>
              <h2 className="text-3xl font-bold mb-2">Order placed!</h2>
              <p className="opacity-90">
                {schedule === "later" ? "We'll have it ready at your time." : `Ready in about ${eta.etaMinutes} min.`} ❤️
              </p>
              {placedCode && <p className="mt-3 text-sm opacity-90">Your order ID is <strong className="tnum">#{placedCode}</strong></p>}
              <div className="mt-8 flex gap-3">
                <Button variant="secondary" onClick={finishOrder} className="min-w-32">Done</Button>
                {placedCode && (
                  <Button asChild variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                    <Link to={`/track?order=${placedCode}`} onClick={finishOrder}>Track order</Link>
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="p-6 border-b">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              {stage === "pay" ? (
                <>
                  <button onClick={() => setStage("details")} aria-label="Back" className="mr-1"><ArrowLeft className="w-5 h-5" /></button>
                  Payment
                </>
              ) : (<><ShoppingBag className="text-primary" /> Your cart</>)}
            </SheetTitle>
          </SheetHeader>
        </div>

        {stage === "details" && (
          <>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {items.length === 0 ? (
                <div className="text-center py-12 opacity-50">
                  <ShoppingBag className="w-12 h-12 mx-auto mb-4" />
                  Your jar's empty.
                </div>
              ) : (
                <>
                  {!orderingOpen && (
                    <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      We're not taking online orders right now. Your cart is saved, so come back when we reopen.
                    </div>
                  )}
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.lineId} className="flex justify-between items-center bg-card p-3 rounded-lg border">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-medium truncate">{item.name}</h4>
                          {item.selectedAddons.length > 0 && <p className="text-xs text-muted-foreground">{describeAddons(item.selectedAddons)}</p>}
                          <p className="text-xs text-primary font-bold tnum">₹{item.price * item.quantity}</p>
                        </div>
                        <div className="flex items-center bg-secondary rounded-md px-1 py-0.5">
                          <button onClick={() => updateQuantity(item.lineId, item.quantity - 1)} aria-label="Decrease" className="grid h-8 w-8 place-items-center"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="text-xs font-bold w-4 text-center tnum">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.lineId, item.quantity + 1)} aria-label="Increase" className="grid h-8 w-8 place-items-center"><Plus className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Order mode */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold">How do you want it?</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {MODES.map(({ id, label, sub, icon: Icon }) => (
                        <button
                          key={id}
                          onClick={() => setMode(id)}
                          className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all ${
                            mode === id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-foreground/20"
                          }`}
                        >
                          <Icon className={`h-5 w-5 ${mode === id ? "text-primary" : "text-muted-foreground"}`} />
                          <span className="text-xs font-semibold">{label}</span>
                          <span className="text-xs text-muted-foreground leading-tight">{sub}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Schedule */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold flex items-center gap-1.5"><Clock className="h-4 w-4" /> When?</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setSchedule("asap")} className={`rounded-xl border p-2.5 text-sm font-medium transition-all ${schedule === "asap" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-foreground/20"}`}>
                        As soon as possible
                      </button>
                      <button onClick={() => setSchedule("later")} className={`rounded-xl border p-2.5 text-sm font-medium transition-all ${schedule === "later" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-foreground/20"}`}>
                        Schedule for later
                      </button>
                    </div>
                    {schedule === "later" && (
                      <Input type="datetime-local" min={minSchedule} value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
                    )}
                    {schedule === "asap" && eta.etaMinutes > 0 && (
                      <p className="text-xs text-muted-foreground">Estimated ready in ~{eta.etaMinutes} min.</p>
                    )}
                  </div>

                  <CustomerLogin onAuthed={(em) => setDetails((d) => ({ ...d, email: em }))} />

                  {/* Details */}
                  <div className="space-y-4 border-t pt-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="cart-name">Name</Label>
                      <Input id="cart-name" autoComplete="name" placeholder="Your name" value={details.name} aria-invalid={showErrors && !nameValid} aria-describedby={showErrors && !nameValid ? "cart-name-error" : undefined} onChange={(e) => setDetails({ ...details, name: e.target.value })} />
                      {showErrors && !nameValid && <p id="cart-name-error" className="text-xs text-destructive">Please enter your name.</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cart-mobile">Mobile number</Label>
                      <Input id="cart-mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile number" maxLength={16} value={details.mobile} aria-invalid={(showErrors || mobileDigits.length > 0) && !mobileValid} aria-describedby={(showErrors || mobileDigits.length >= 10) && !mobileValid ? "cart-mobile-error" : undefined} onChange={(e) => setDetails({ ...details, mobile: e.target.value.replace(/[^\d+\s-]/g, "") })} />
                      {(showErrors || mobileDigits.length >= 10) && !mobileValid && <p id="cart-mobile-error" className="text-xs text-destructive">Enter a valid mobile number (10 digits).</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cart-email">Email <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input id="cart-email" type="email" autoComplete="email" placeholder="you@example.com" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
                    </div>
                    {mode === "delivery" && (
                      <>
                        <div className="space-y-1.5">
                          <Label htmlFor="cart-hostel">Hostel</Label>
                          <select id="cart-hostel" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm" value={details.hostel} onChange={(e) => setDetails({ ...details, hostel: e.target.value })}>
                            <option value="">Where on campus?</option>
                            {HOSTELS.map((h) => <option key={h} value={h}>{h}</option>)}
                            <option value="Other">Other</option>
                          </select>
                        </div>
                        {details.hostel === "Other" && (
                          <div className="space-y-1.5">
                            <Label htmlFor="cart-hostel-other">Hostel name</Label>
                            <Input id="cart-hostel-other" placeholder="Enter your hostel name" value={details.customHostel} onChange={(e) => setDetails({ ...details, customHostel: e.target.value })} />
                          </div>
                        )}
                      </>
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor="cart-note">Note for the kitchen <span className="font-normal text-muted-foreground">(optional)</span></Label>
                      <Input id="cart-note" placeholder="Less spicy, no onions" value={details.note} onChange={(e) => setDetails({ ...details, note: e.target.value })} />
                    </div>
                  </div>
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 bg-card border-t space-y-2 tnum">
                <div className="flex justify-between text-sm"><span>Subtotal</span><span>₹{subtotal}</span></div>
                <div className="flex justify-between text-sm"><span>GST (5%)</span><span>₹{gst}</span></div>
                {deliveryFee > 0 && <div className="flex justify-between text-sm"><span>Delivery</span><span>₹{deliveryFee}</span></div>}
                <div className="flex justify-between text-xl font-bold border-t pt-2"><span>Total</span><span className="text-primary">₹{finalTotal}</span></div>
                <Button onClick={proceedToPay} disabled={!orderingOpen} className="w-full py-6 text-lg font-bold gap-2 mt-2"><Send className="w-5 h-5" /> Proceed to pay</Button>
              </div>
            )}
          </>
        )}

        {stage === "pay" && (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">{modeLabel}{schedule === "later" && scheduledFor ? ` · ${new Date(scheduledFor).toLocaleString()}` : ""}</p>
              <p className="text-4xl font-bold text-primary tnum">₹{finalTotal}</p>
              <p className="text-xs text-muted-foreground mt-1">to {CAFE_UPI_ID}</p>
            </div>

            <div className="rounded-xl border bg-card p-3 text-sm">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {details.name.trim()} · {details.mobile.trim()}{mode === "delivery" && hostelName.trim() ? ` · ${hostelName.trim()}` : ""}
              </p>
              <ul className="space-y-1">
                {items.map((item) => (
                  <li key={item.lineId} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{item.name} × {item.quantity}</span>
                    <span className="tnum">₹{item.price * item.quantity}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">Includes 5% GST{deliveryFee > 0 ? ` and ₹${deliveryFee} delivery` : ""}.</p>
            </div>

            {!IS_UPI_CONFIGURED ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                UPI is temporarily unavailable. You can still place the order and pay at the counter.
              </div>
            ) : isMobileDevice() ? (
              <Button onClick={openUpiApp} className="w-full py-6 text-lg font-bold gap-2"><Smartphone className="w-5 h-5" /> Pay ₹{finalTotal} via UPI</Button>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-5">
                <p className="text-sm font-medium">Scan with any UPI app</p>
                <div className="rounded-lg bg-white p-3"><QRCodeSVG value={upiLink} size={180} /></div>
                <p className="text-xs text-muted-foreground text-center">Open GPay / PhonePe / Paytm and scan to pay.</p>
              </div>
            )}

            {IS_UPI_CONFIGURED && (
              <>
                <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                  <Label className="text-sm font-medium">UPI reference no. (optional)</Label>
                  <Input placeholder="12-digit ref from your app" value={upiRef} onChange={(e) => setUpiRef(e.target.value)} inputMode="numeric" />
                </div>

                <Button onClick={() => finalizeOrder("upi")} disabled={isSubmitting} className="w-full py-6 text-lg font-bold gap-2">
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />} I've paid — place order
                </Button>
              </>
            )}
            <button type="button" onClick={() => finalizeOrder("counter")} disabled={isSubmitting} className="w-full text-sm text-muted-foreground underline underline-offset-2 hover:text-primary disabled:opacity-50">
              or pay at the counter
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default CartSheet;
