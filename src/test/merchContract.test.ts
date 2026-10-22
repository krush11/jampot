import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261022000000_merch_shop.sql"),
  "utf8",
).toLowerCase();

const uncapped = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261022020000_merch_uncapped_preorders.sql"),
  "utf8",
).toLowerCase();

const noDate = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261022040000_merch_preorder_without_date.sql"),
  "utf8",
).toLowerCase();

const loyaltyRemoval = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261022050000_remove_loyalty_points.sql"),
  "utf8",
).toLowerCase();

/** The SQL text of one `create ... function public.<name>` statement in `source`. */
const bodyIn = (source: string, name: string) => {
  const start = source.indexOf(`function public.${name}(`);
  expect(start, `function ${name} exists`).toBeGreaterThan(-1);
  const end = source.indexOf("$$;", source.indexOf("$$", start) + 2);
  return source.slice(start, end);
};
const functionBody = (name: string) => bodyIn(migration, name);

const photoReadMigration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261022010000_merch_photo_admin_read.sql"),
  "utf8",
).toLowerCase();

describe("merch photo deletion", () => {
  it("lets admins (and only admins) see merch files, since storage.remove() needs SELECT to delete", () => {
    expect(photoReadMigration).toContain("create policy merch_photos_admin_select");
    expect(photoReadMigration).toContain("for select to authenticated");
    expect(photoReadMigration).toContain("public.has_role(auth.uid(), 'admin')");
    expect(photoReadMigration).not.toContain("to anon");
  });
});

describe("merch migration contract", () => {
  it("creates the four merch tables and the SKU overview", () => {
    for (const table of ["merch_products", "merch_variants", "merch_orders", "merch_order_items"]) {
      expect(migration).toContain(`create table public.${table}`);
      expect(migration).toContain(`alter table public.${table} enable row level security`);
    }
    expect(migration).toContain("create or replace view public.merch_sku_overview");
  });

  it("keeps stock non-negative and caps quantities in the database", () => {
    expect(migration).toContain("stock integer not null default 0 check (stock >= 0)");
    expect(migration).toContain("quantity integer not null check (quantity between 1 and 10)");
  });

  it("stores one expected arrival date per product, not per variant", () => {
    const products = migration.slice(
      migration.indexOf("create table public.merch_products"),
      migration.indexOf("create table public.merch_variants"),
    );
    const variants = migration.slice(
      migration.indexOf("create table public.merch_variants"),
      migration.indexOf("create table public.merch_orders"),
    );
    expect(products).toContain("expected_arrival date");
    expect(products).toContain("allow_preorder boolean");
    expect(variants).not.toContain("expected_arrival");
  });

  it("denies the browser direct writes to orders and only allows status columns for staff", () => {
    expect(migration).toContain(
      "revoke all on public.merch_products, public.merch_variants, public.merch_orders, public.merch_order_items",
    );
    expect(migration).toContain("grant update (status, payment_status) on public.merch_orders to authenticated");
    expect(migration).not.toMatch(/grant (insert|delete)[^;]*public\.merch_(orders|order_items)/);
  });

  it("limits product and variant writes to admins and hides inactive products from the public", () => {
    expect(migration).toContain("create policy merch_products_admin_write");
    expect(migration).toContain("create policy merch_variants_admin_write");
    expect(migration).toContain("using (is_active or public.is_merch_staff())");
  });

  it("creates orders only through security-definer RPCs with a pinned search_path", () => {
    for (const fn of ["place_merch_order", "submit_merch_payment", "receive_merch_stock", "set_merch_arrival"]) {
      const body = functionBody(fn);
      expect(body, fn).toContain("security definer");
      expect(body, fn).toContain("set search_path = public, pg_temp");
    }
  });

  it("locks variant rows and computes prices on the server so stock cannot be oversold", () => {
    const place = bodyIn(noDate, "place_merch_order");
    expect(place).toContain("for update of v");
    expect(place).toContain("coalesce(v_variant.price_override, v_product.base_price)");
    // Concurrent orders lock rows in the same order to avoid deadlocks.
    expect(place).toContain("order by 1");
    // The browser never sends a price.
    expect(place).not.toMatch(/\(e ->> 'price'\)/);
  });

  it("holds stock for 30 minutes and lets unpaid holds expire", () => {
    expect(migration).toContain("interval '30 minutes'");
    expect(functionBody("expire_stale_merch_orders")).toContain("payment_status = 'expired'");
    expect(bodyIn(noDate, "place_merch_order")).toContain("perform public.expire_stale_merch_orders()");
  });

  it("returns stock when an order is cancelled, including from payment-only updates", () => {
    expect(migration).toContain("create trigger merch_orders_restore_on_cancel");
    // A column-specific trigger would miss expiry, which only sets payment_status.
    expect(migration).not.toContain("after update of status on public.merch_orders");
    expect(migration).toContain("when (new.status = 'cancelled' and old.status <> 'cancelled')");
    expect(migration).toContain("new.payment_status in ('failed', 'refunded', 'expired')");
  });

  it("blocks pickup until pre-order stock has been allocated", () => {
    expect(migration).toContain("Pre-order stock has not arrived yet".toLowerCase());
    expect(functionBody("receive_merch_stock")).toContain("merch_allocate_preorders");
  });

  it("restricts photo uploads to admins in a size- and type-limited public bucket", () => {
    expect(migration).toContain("values ('merch', 'merch', true, 5242880");
    expect(migration).toContain("array['image/jpeg', 'image/png', 'image/webp']");
    for (const op of ["insert", "update", "delete"]) {
      expect(migration).toContain(`create policy merch_photos_admin_${op}`);
    }
    expect(migration).not.toMatch(/on storage\.objects for (insert|update|delete) to anon/);
  });

  it("exposes the SKU overview to staff only", () => {
    expect(migration).toContain("with (security_invoker = true)");
    expect(migration).toContain("where public.is_merch_staff()");
    expect(migration).toContain("revoke all on public.merch_sku_overview from anon, authenticated");
    expect(migration).toContain("grant select on public.merch_sku_overview to authenticated");
  });

  it("accepts uncapped pre-orders whenever pre-orders are on, with or without an arrival date", () => {
    expect(uncapped).toContain("alter table public.merch_variants drop column preorder_slots");
    const place = bodyIn(noDate, "place_merch_order");
    expect(place).not.toContain("preorder_slots");
    expect(place).toContain("v_product.allow_preorder");
    // The arrival date is optional: made-to-order items have none to promise.
    expect(place).not.toContain("expected_arrival is not null");
    // The overview and cancel trigger no longer know about slots either.
    expect(uncapped).not.toMatch(/preorder_slots_left/);
    expect(bodyIn(uncapped, "merch_restore_on_cancel")).not.toContain("preorder_slots");
  });

  it("refuses to delete a variant that open orders still depend on", () => {
    const guard = bodyIn(noDate, "merch_variants_guard_delete");
    expect(guard).toContain("o.status in ('placed', 'awaiting_arrival', 'ready')");
    expect(guard).toContain("raise exception");
    expect(noDate).toContain("before delete on public.merch_variants");
  });

  it("removes loyalty points and streaks but keeps saved checkout details", () => {
    expect(loyaltyRemoval).toContain("drop function if exists public.handle_order_loyalty()");
    for (const column of ["points", "current_streak", "longest_streak", "last_order_date"]) {
      expect(loyaltyRemoval).toContain(`drop column if exists ${column}`);
    }
    const profile = bodyIn(loyaltyRemoval, "handle_order_profile");
    expect(profile).not.toMatch(/points|streak/);
    for (const kept of ["full_name", "mobile", "hostel", "total_orders", "total_spent"]) {
      expect(profile).toContain(kept);
    }
  });

  it("keeps the SKU overview staff-only after it is rebuilt", () => {
    expect(uncapped).toContain("with (security_invoker = true)");
    expect(uncapped).toContain("where public.is_merch_staff()");
    expect(uncapped).toContain("revoke all on public.merch_sku_overview from anon, authenticated");
    expect(uncapped).toContain("grant select on public.merch_sku_overview to authenticated");
  });

  it("publishes merch orders to realtime for the admin page", () => {
    expect(migration).toContain("alter publication supabase_realtime add table public.merch_orders");
  });
});
