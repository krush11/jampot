import React, { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, Clock, Loader2, MessageCircle, PackageCheck, Phone, ShoppingBag, X } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatArrival, money, orderCode, toneClass, type OrderWithItems, type SkuTone } from "@/lib/merch";

interface MerchOrdersProps {
  orders: OrderWithItems[];
  onChanged: () => Promise<void>;
}

type Filter = "active" | "awaiting_arrival" | "ready" | "collected" | "cancelled" | "all";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "awaiting_arrival", label: "Awaiting arrival" },
  { id: "ready", label: "Ready" },
  { id: "collected", label: "Collected" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
];

const statusTone: Record<string, SkuTone> = {
  placed: "warn",
  awaiting_arrival: "warn",
  ready: "ok",
  collected: "muted",
  cancelled: "bad",
};

const paymentTone: Record<string, SkuTone> = {
  awaiting_payment: "muted",
  paid_unverified: "warn",
  paid: "ok",
  failed: "bad",
  expired: "bad",
  refunded: "muted",
};

const label = (value: string) => value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Indian numbers are stored without the country code. */
const dialNumber = (mobile: string) => (mobile.length === 10 ? `91${mobile}` : mobile);

type Pending =
  | { kind: "failed"; order: OrderWithItems }
  | { kind: "cancel"; order: OrderWithItems }
  | { kind: "refund"; order: OrderWithItems };

const CONFIRM_COPY: Record<Pending["kind"], { title: string; body: (paid: boolean) => string; action: string }> = {
  failed: {
    title: "Mark payment as failed?",
    body: () => "The order is cancelled and its stock goes back on the shelf. This can't be undone.",
    action: "Mark failed",
  },
  cancel: {
    title: "Cancel this order?",
    body: (paid) =>
      `The order is cancelled and its stock goes back on the shelf.${paid ? " The customer has paid, so refund them by UPI separately." : ""} This can't be undone.`,
    action: "Cancel order",
  },
  refund: {
    title: "Mark as refunded?",
    body: () => "Use this after you've sent the money back by UPI. The order is cancelled and the stock returns.",
    action: "Mark refunded",
  },
};

const OrderCard: React.FC<{
  order: OrderWithItems;
  busy: boolean;
  onUpdate: (order: OrderWithItems, patch: { status?: string; payment_status?: string }, message: string) => void;
  onConfirm: (pending: Pending) => void;
}> = ({ order, busy, onUpdate, onConfirm }) => {
  const paid = order.payment_status === "paid";
  const paymentReceived = paid || order.payment_status === "paid_unverified";
  const live = order.status !== "cancelled";
  const waitingForStock = order.merch_order_items.some((item) => !item.allocated);

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="tnum">#{orderCode(order.id)}</strong>
              <Badge className={toneClass[statusTone[order.status] ?? "muted"]}>{label(order.status)}</Badge>
              <Badge className={toneClass[paymentTone[order.payment_status] ?? "muted"]}>{label(order.payment_status)}</Badge>
            </div>
            <p className="mt-1 text-sm">
              {order.customer_name} · <span className="tnum">{order.customer_mobile}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {format(parseISO(order.created_at), "dd MMM, HH:mm")}
              {order.payment_status === "awaiting_payment" && live && ` · held until ${format(parseISO(order.reserved_until), "HH:mm")}`}
              {order.payment_ref ? ` · UTR ${order.payment_ref}` : order.payment_status === "paid_unverified" ? " · no UTR given" : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold tnum">{money(order.total_amount)}</p>
            <div className="mt-1 flex justify-end gap-1">
              <Button asChild variant="outline" size="icon" className="h-9 w-9">
                <a href={`tel:+${dialNumber(order.customer_mobile)}`} aria-label={`Call ${order.customer_name}`}>
                  <Phone className="h-4 w-4" />
                </a>
              </Button>
              <Button asChild variant="outline" size="icon" className="h-9 w-9">
                <a href={`https://wa.me/${dialNumber(order.customer_mobile)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${order.customer_name}`}>
                  <MessageCircle className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </div>
        </div>

        <ul className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
          {order.merch_order_items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span>
                {item.quantity} × {item.product_name} <span className="text-muted-foreground">({item.variant_label})</span>
              </span>
              <span className="flex items-center gap-2">
                {item.is_preorder && (
                  <Badge className={toneClass[item.allocated ? "ok" : "warn"]}>
                    {item.allocated ? "Pre-order · stock set aside" : item.promised_arrival ? `Pre-order · due ${formatArrival(item.promised_arrival)}` : "Pre-order · awaiting stock"}
                  </Badge>
                )}
                <span className="tnum text-muted-foreground">{money(item.unit_price * item.quantity)}</span>
              </span>
            </li>
          ))}
        </ul>
        {order.customer_note && <p className="text-sm text-muted-foreground">Note: {order.customer_note}</p>}

        {live && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            {order.payment_status === "paid_unverified" && (
              <>
                <Button size="sm" className="gap-1.5" disabled={busy} onClick={() => onUpdate(order, { payment_status: "paid" }, "Payment verified")}>
                  <Check className="h-4 w-4" /> Verified paid
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5" disabled={busy} onClick={() => onConfirm({ kind: "failed", order })}>
                  <X className="h-4 w-4" /> Failed
                </Button>
              </>
            )}

            {order.status === "placed" && order.payment_status !== "awaiting_payment" && (
              <Button
                size="sm"
                variant={paymentReceived ? "default" : "outline"}
                className="gap-1.5"
                disabled={busy || !paymentReceived}
                title={paymentReceived ? undefined : "Payment hasn't been received yet"}
                onClick={() => onUpdate(order, { status: "ready" }, "Marked ready for pickup")}
              >
                <PackageCheck className="h-4 w-4" /> Mark ready
              </Button>
            )}

            {order.status === "awaiting_arrival" && waitingForStock && (
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" /> Waiting for stock. Use Receive stock on the SKUs tab.
              </span>
            )}

            {order.status === "ready" && (
              <Button
                size="sm"
                className="gap-1.5"
                disabled={busy || !paid}
                title={paid ? undefined : "Verify the payment first"}
                onClick={() => onUpdate(order, { status: "collected" }, "Marked collected")}
              >
                <ShoppingBag className="h-4 w-4" /> Mark collected
              </Button>
            )}
            {order.status === "ready" && !paid && order.payment_status === "paid_unverified" && (
              <span className="text-xs text-muted-foreground">Verify the payment before handing over.</span>
            )}

            {order.status !== "collected" && (
              <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:text-destructive" disabled={busy} onClick={() => onConfirm({ kind: "cancel", order })}>
                {order.payment_status === "awaiting_payment" ? "Cancel hold" : "Cancel order"}
              </Button>
            )}
            {order.status === "collected" && paid && (
              <Button size="sm" variant="ghost" className="ml-auto text-destructive hover:text-destructive" disabled={busy} onClick={() => onConfirm({ kind: "refund", order })}>
                Refund
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Section: React.FC<{ title: string; hint?: string; count: number; children: React.ReactNode }> = ({ title, hint, count, children }) => (
  <section className="space-y-3">
    <div>
      <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
        {title}
        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-muted px-1.5 text-xs font-bold tnum">{count}</span>
      </h2>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
    {children}
  </section>
);

const MerchOrders: React.FC<MerchOrdersProps> = ({ orders, onChanged }) => {
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>("active");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const toVerify = useMemo(() => orders.filter((o) => o.payment_status === "paid_unverified" && o.status !== "cancelled"), [orders]);
  const holds = useMemo(() => orders.filter((o) => o.payment_status === "awaiting_payment" && o.status !== "cancelled"), [orders]);

  const counts = useMemo(() => {
    const by = (status: string) => orders.filter((o) => o.status === status).length;
    return {
      active: orders.filter((o) => ["placed", "awaiting_arrival", "ready"].includes(o.status) && o.payment_status !== "awaiting_payment").length,
      awaiting_arrival: by("awaiting_arrival"),
      ready: by("ready"),
      collected: by("collected"),
      cancelled: by("cancelled"),
      all: orders.length,
    } satisfies Record<Filter, number>;
  }, [orders]);

  const filtered = useMemo(() => {
    switch (filter) {
      case "active":
        return orders.filter((o) => ["placed", "awaiting_arrival", "ready"].includes(o.status) && o.payment_status !== "awaiting_payment");
      case "all":
        return orders;
      default:
        return orders.filter((o) => o.status === filter);
    }
  }, [orders, filter]);

  const update = async (order: OrderWithItems, patch: { status?: string; payment_status?: string }, message: string) => {
    setBusyId(order.id);
    const { error } = await supabase.from("merch_orders").update(patch).eq("id", order.id);
    setBusyId(null);
    if (error) {
      toast({ title: "Order update failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: message, description: `#${orderCode(order.id)} · ${order.customer_name}` });
    }
    await onChanged();
  };

  const runPending = async () => {
    if (!pending) return;
    const { kind, order } = pending;
    setPending(null);
    if (kind === "failed") await update(order, { payment_status: "failed" }, "Payment marked failed");
    if (kind === "cancel") await update(order, { status: "cancelled" }, "Order cancelled");
    if (kind === "refund") await update(order, { payment_status: "refunded" }, "Marked refunded");
  };

  const copy = pending ? CONFIRM_COPY[pending.kind] : null;

  return (
    <div className="space-y-10">
      <Section title="Check payments" count={toVerify.length} hint="Customers say they've paid by UPI. Confirm the money arrived (amount and reference) before handing anything over.">
        {toVerify.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nothing to verify right now.</p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {toVerify.map((order) => (
              <OrderCard key={order.id} order={order} busy={busyId === order.id} onUpdate={update} onConfirm={setPending} />
            ))}
          </div>
        )}
      </Section>

      {holds.length > 0 && (
        <Section title="Awaiting payment" count={holds.length} hint="Stock is held for 30 minutes, then released automatically.">
          <div className="grid gap-3 xl:grid-cols-2">
            {holds.map((order) => (
              <OrderCard key={order.id} order={order} busy={busyId === order.id} onUpdate={update} onConfirm={setPending} />
            ))}
          </div>
        </Section>
      )}

      <Section title="Orders" count={counts[filter]}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter orders">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`min-h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                filter === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40"
              }`}
            >
              {item.label} <span className="tnum font-semibold">{counts[item.id]}</span>
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No orders here.</p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {filtered.map((order) => (
              <OrderCard key={order.id} order={order} busy={busyId === order.id} onUpdate={update} onConfirm={setPending} />
            ))}
          </div>
        )}
      </Section>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending && copy ? `#${orderCode(pending.order.id)} · ${pending.order.customer_name}. ${copy.body(pending.order.payment_status === "paid" || pending.order.payment_status === "paid_unverified")}` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={runPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {busyId ? <Loader2 className="h-4 w-4 animate-spin" /> : copy?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MerchOrders;
