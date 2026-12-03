import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { AlertCircle, Check, ChefHat, Loader2, PackageSearch, Shirt } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { money, toneClass, type SkuTone } from "@/lib/merch";
import { isDefaultLabel } from "@/lib/merchShop";
import { guessKind, parseOrderCode } from "@/lib/orderCode";

interface TrackItem {
  name: string;
  quantity: number;
  price: number;
  variant?: string;
  addons?: string[];
}

interface TrackedOrder {
  kind: "food" | "merch";
  code: string;
  status: string;
  payment_status: string;
  payment_method?: string;
  order_mode?: string;
  hostel_name?: string | null;
  scheduled_for?: string | null;
  kitchen_eta?: number | null;
  reserved_until?: string;
  created_at: string;
  status_updated_at: string;
  total_amount: number;
  items: TrackItem[];
}

const FOOD_STEPS = [
  { key: "pending", label: "Order placed", hint: "The kitchen has your order." },
  { key: "preparing", label: "Preparing", hint: "Your food is being made." },
  { key: "ready", label: "Ready", hint: "Ready for pickup or on its way." },
  { key: "completed", label: "Completed", hint: "Handed over. Enjoy!" },
];

const MERCH_STEPS = [
  { key: "reserved", label: "Reserved", hint: "Your items are on hold while you pay." },
  { key: "submitted", label: "Payment submitted", hint: "Waiting for the café to confirm your UPI payment." },
  { key: "verified", label: "Payment verified", hint: "Payment confirmed. We're getting it ready." },
  { key: "ready", label: "Ready for pickup", hint: "Collect it from Café Jampot." },
  { key: "collected", label: "Collected", hint: "All done. Thank you!" },
];

const paymentLabel: Record<string, { label: string; tone: SkuTone }> = {
  unpaid: { label: "Pay at counter", tone: "muted" },
  awaiting_payment: { label: "Awaiting payment", tone: "warn" },
  paid_unverified: { label: "Payment being verified", tone: "warn" },
  paid: { label: "Paid", tone: "ok" },
  failed: { label: "Payment failed", tone: "bad" },
  refunded: { label: "Refunded", tone: "muted" },
  expired: { label: "Reservation expired", tone: "bad" },
};

const modeLabel: Record<string, string> = { pickup: "Pickup", dine_in: "Dine-in", delivery: "Delivery" };

const foodStep = (order: TrackedOrder) => Math.max(0, FOOD_STEPS.findIndex((step) => step.key === order.status));

/** The latest merch step reached. Pickup steps only count once the payment is verified. */
const merchStep = (order: TrackedOrder) => {
  if (order.payment_status === "paid_unverified") return 1;
  if (order.payment_status !== "paid") return 0;
  if (order.status === "collected") return 4;
  if (order.status === "ready") return 3;
  return 2;
};

/** Cancelled, expired, failed or refunded orders stop moving; so does a finished one. */
const isTerminal = (order: TrackedOrder) =>
  order.status === "cancelled" ||
  order.status === "completed" ||
  order.status === "collected" ||
  ["expired", "failed", "refunded"].includes(order.payment_status);

const lostReason = (order: TrackedOrder): string | null => {
  if (order.payment_status === "expired") return "The reservation expired before payment was received, so the items went back on the shelf. If you've already paid, show this order code at the café.";
  if (order.payment_status === "failed") return "We couldn't confirm the payment for this order. Please contact the café.";
  if (order.payment_status === "refunded") return "This order was refunded.";
  if (order.status === "cancelled") return "This order was cancelled. Contact the café if you weren't expecting this.";
  return null;
};

/**
 * `current` is the latest step the order has REACHED. Every reached step is ticked;
 * the latest one is highlighted with its explanation, and the next one is shown as
 * "Up next". A stopped order (cancelled, expired, ...) shows only what it reached.
 */
const Stepper: React.FC<{ steps: { key: string; label: string; hint: string }[]; current: number; stopped: boolean }> = ({
  steps,
  current,
  stopped,
}) => (
  <ol>
    {steps.map((step, index) => {
      const reached = index <= current;
      const latest = index === current && !stopped;
      const next = index === current + 1 && !stopped;
      return (
        <li key={step.key} className="flex gap-3" aria-current={latest ? "step" : undefined}>
          <div className="flex flex-col items-center">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${
                reached
                  ? `border-primary bg-primary text-primary-foreground ${latest ? "ring-4 ring-primary/20" : ""}`
                  : next
                    ? "border-dashed border-primary/60 text-primary"
                    : "border-border text-muted-foreground"
              }`}
            >
              {reached ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
            </span>
            {index < steps.length - 1 && <span className={`my-1 w-0.5 flex-1 ${index < current ? "bg-primary" : "bg-border"}`} />}
          </div>
          <div className="pb-5">
            <p className={`flex flex-wrap items-center gap-2 leading-7 ${reached ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}>
              {step.label}
              {latest && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">Now</span>
              )}
              {next && <span className="text-xs font-normal text-muted-foreground">Up next</span>}
              <span className="sr-only">{reached ? (latest ? "(current step)" : "(done)") : "(not yet)"}</span>
            </p>
            {latest && <p className="text-sm text-muted-foreground">{step.hint}</p>}
          </div>
        </li>
      );
    })}
  </ol>
);

const Items: React.FC<{ order: TrackedOrder }> = ({ order }) => (
  <div className="rounded-2xl border border-border bg-card p-4">
    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Items</h3>
    <ul className="mt-2 divide-y divide-border">
      {order.items.map((item, index) => (
        <li key={`${item.name}-${index}`} className="flex justify-between gap-3 py-2 text-sm">
          <span>
            {item.quantity} × {item.name}
            {item.variant && !isDefaultLabel(item.variant) && <span className="text-muted-foreground"> ({item.variant})</span>}
            {item.addons && item.addons.length > 0 && (
              <span className="block text-xs font-medium text-primary">{item.addons.map((name) => `+ ${name}`).join(", ")}</span>
            )}
          </span>
          <span className="tnum text-muted-foreground">{money(item.price * item.quantity)}</span>
        </li>
      ))}
    </ul>
    <p className="mt-2 flex justify-between border-t border-border pt-3 font-semibold">
      <span>Total{order.kind === "food" ? " (incl. GST)" : ""}</span>
      <span className="tnum">{money(order.total_amount)}</span>
    </p>
  </div>
);

const PaymentBadge: React.FC<{ status: string }> = ({ status }) => {
  const info = paymentLabel[status] ?? { label: status.replace("_", " "), tone: "muted" as const };
  return <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClass[info.tone]}`}>{info.label}</span>;
};

const FoodStatus: React.FC<{ order: TrackedOrder }> = ({ order }) => {
  const stopped = order.status === "cancelled";
  const reason = lostReason(order);
  const scheduled = order.scheduled_for ? format(parseISO(order.scheduled_for), "d MMM, h:mm a") : null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ChefHat className="h-5 w-5 text-primary" aria-hidden />
          <h2 className="font-display text-xl font-bold">Food order</h2>
          <PaymentBadge status={order.payment_status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {modeLabel[order.order_mode ?? ""] ?? "Order"}
          {order.hostel_name ? ` to ${order.hostel_name}` : ""}
          {scheduled ? ` · scheduled for ${scheduled}` : order.kitchen_eta && !isTerminal(order) ? ` · about ${order.kitchen_eta} min` : ""}
        </p>
        {reason && order.status === "cancelled" && (
          <p className="mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {reason}
          </p>
        )}
        <div className="mt-5">
          <Stepper steps={FOOD_STEPS} current={foodStep(order)} stopped={stopped} />
        </div>
      </div>
      <Items order={order} />
    </div>
  );
};

const MerchStatus: React.FC<{ order: TrackedOrder }> = ({ order }) => {
  const reason = lostReason(order);
  const awaiting = order.payment_status === "awaiting_payment" && !reason;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Shirt className="h-5 w-5 text-primary" aria-hidden />
          <h2 className="font-display text-xl font-bold">Merch order</h2>
          <PaymentBadge status={order.payment_status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Campus pickup at Café Jampot</p>
        {reason && (
          <p className="mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {reason}
          </p>
        )}
        {awaiting && order.reserved_until && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Your items are held until {format(parseISO(order.reserved_until), "h:mm a")}. Finish paying from the merch cart before then.
          </p>
        )}
        <div className="mt-5">
          <Stepper steps={MERCH_STEPS} current={merchStep(order)} stopped={Boolean(reason)} />
        </div>
      </div>
      <Items order={order} />
    </div>
  );
};

const TrackOrder: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [codeInput, setCodeInput] = useState(params.get("order") ?? params.get("code") ?? "");
  const [mobileInput, setMobileInput] = useState("");
  const [submitted, setSubmitted] = useState<{ code: string; mobile: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const kind = guessKind(codeInput);

  const query = useQuery({
    queryKey: ["track-order", submitted?.code, submitted?.mobile],
    enabled: Boolean(submitted),
    retry: false,
    queryFn: async (): Promise<TrackedOrder | null> => {
      const { data, error } = await supabase.rpc("track_order", {
        p_code: submitted!.code,
        p_mobile: submitted!.mobile,
      });
      if (error) throw error;
      return (data as unknown as TrackedOrder | null) ?? null;
    },
    refetchInterval: (state) => (state.state.data && !isTerminal(state.state.data) ? 20_000 : false),
  });

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseOrderCode(codeInput);
    const digits = mobileInput.replace(/\D/g, "");
    if (!parsed) {
      setFormError("Enter your order ID as it appears on your confirmation, starting with F- (food) or M- (merch).");
      return;
    }
    if (digits.length < 10) {
      setFormError("Enter the 10-digit mobile number you used for the order.");
      return;
    }
    setFormError(null);
    setSubmitted({ code: parsed.code, mobile: digits });
    // Not "code": Supabase reads ?code= as a login code from an email link.
    setParams({ order: parsed.code }, { replace: true });
  };

  const order = query.data;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header active="track" />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:py-12">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-primary">Track order</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Where's my order?</h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Enter the order ID from your confirmation. Food orders start with <strong>F-</strong>, merch orders with <strong>M-</strong>.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5" noValidate>
          <div>
            <Label htmlFor="track-code">Order ID</Label>
            <Input
              id="track-code"
              value={codeInput}
              onChange={(event) => setCodeInput(event.target.value)}
              placeholder="F-AB12CD34 or M-AB12CD34"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 tnum uppercase"
              aria-describedby="track-kind"
            />
            <p id="track-kind" className="mt-1.5 min-h-5 text-xs text-muted-foreground" aria-live="polite">
              {kind === "food" && "Food order"}
              {kind === "merch" && "Merch order"}
            </p>
          </div>
          <div>
            <Label htmlFor="track-mobile">Mobile number</Label>
            <Input
              id="track-mobile"
              value={mobileInput}
              onChange={(event) => setMobileInput(event.target.value)}
              placeholder="The number used on the order"
              inputMode="tel"
              autoComplete="tel"
              className="mt-1.5"
            />
          </div>
          {formError && (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          )}
          <Button type="submit" className="w-full gap-2" disabled={query.isFetching && !order}>
            {query.isFetching && !order ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageSearch className="h-4 w-4" />}
            Track order
          </Button>
        </form>

        <div className="mt-6" aria-live="polite">
          {query.isError && (
            <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {query.error instanceof Error ? query.error.message : "Couldn't look that up. Please try again."}
            </p>
          )}
          {submitted && !query.isFetching && !query.isError && order === null && (
            <p className="flex gap-2 rounded-xl border border-border bg-card p-4 text-sm" role="status">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              We couldn't find an order with that ID and mobile number. Check both and try again.
            </p>
          )}
          {order && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold tnum">#{order.code}</p>
                <p className="text-xs text-muted-foreground">
                  Updated {formatDistanceToNow(parseISO(order.status_updated_at), { addSuffix: true })}
                </p>
              </div>
              {order.kind === "food" ? <FoodStatus order={order} /> : <MerchStatus order={order} />}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default TrackOrder;
