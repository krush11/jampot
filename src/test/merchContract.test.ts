import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (name: string) =>
  readFileSync(resolve(process.cwd(), `supabase/migrations/${name}.sql`), "utf8").toLowerCase();

// Migrations apply in order, so each assertion below reads the migration that
// holds the *latest* definition of the thing it checks.
const base = read("20261022000000_merch_shop");
const photoRead = read("20261022010000_merch_photo_admin_read");
const cron = read("20261022030000_merch_expire_holds_cron");
const guard = read("20261022040000_merch_preorder_without_date");
const loyalty = read("20261022050000_remove_loyalty_points");
const interest = read("20261022060000_merch_interest_replaces_preorders");
const payment = read("20261022070000_merch_payment_without_preorders");
const normalize = read("20261022080000_merch_interest_normalize_mobile");

/** The SQL text of one `create ... function public.<name>` statement in `source`. */
const bodyIn = (source: string, name: string) => {
  const start = source.indexOf(`function public.${name}(`);
  expect(start, `function ${name} exists`).toBeGreaterThan(-1);
  const end = source.indexOf("$$;", source.indexOf("$$", start) + 2);
  return source.slice(start, end);
};

describe("merch schema", () => {
  it("creates the merch tables with row level security and the staff-only SKU overview", () => {
    for (const table of ["merch_products", "merch_variants", "merch_orders", "merch_order_items"]) {
      expect(base).toContain(`create table public.${table}`);
      expect(base).toContain(`alter table public.${table} enable row level security`);
    }
    expect(interest).toContain("create or replace view public.merch_sku_overview");
    expect(interest).toContain("with (security_invoker = true)");
    expect(interest).toContain("where public.is_merch_staff()");
    expect(interest).toContain("revoke all on public.merch_sku_overview from anon, authenticated");
    expect(interest).toContain("grant select on public.merch_sku_overview to authenticated");
  });

  it("keeps stock non-negative and caps quantities in the database", () => {
    expect(base).toContain("stock integer not null default 0 check (stock >= 0)");
    expect(base).toContain("quantity integer not null check (quantity between 1 and 10)");
  });

  it("stores one optional expected arrival per product, never per variant", () => {
    const products = base.slice(base.indexOf("create table public.merch_products"), base.indexOf("create table public.merch_variants"));
    const variants = base.slice(base.indexOf("create table public.merch_variants"), base.indexOf("create table public.merch_orders"));
    expect(products).toContain("expected_arrival date");
    expect(variants).not.toContain("expected_arrival");
  });

  it("limits product and variant writes to admins and hides inactive products", () => {
    expect(base).toContain("create policy merch_products_admin_write");
    expect(base).toContain("create policy merch_variants_admin_write");
    expect(base).toContain("using (is_active or public.is_merch_staff())");
  });

  it("denies the browser direct order writes; staff may change only status and payment_status", () => {
    expect(base).toContain("revoke all on public.merch_products, public.merch_variants, public.merch_orders, public.merch_order_items");
    expect(base).toContain("grant update (status, payment_status) on public.merch_orders to authenticated");
    expect(base).not.toMatch(/grant (insert|delete)[^;]*public\.merch_(orders|order_items)/);
  });

  it("publishes merch orders to realtime for the admin tabs", () => {
    expect(base).toContain("alter publication supabase_realtime add table public.merch_orders");
  });
});

describe("ordering", () => {
  const place = bodyIn(interest, "place_merch_order");

  it("creates orders only through security-definer functions with a pinned search_path", () => {
    for (const [source, fn] of [
      [interest, "place_merch_order"],
      [payment, "submit_merch_payment"],
      [interest, "receive_merch_stock"],
      [base, "set_merch_arrival"],
      [normalize, "show_merch_interest"],
    ] as const) {
      const body = bodyIn(source, fn);
      expect(body, fn).toContain("security definer");
      expect(body, fn).toContain("set search_path = public, pg_temp");
    }
  });

  it("locks variant rows in a fixed order and prices everything on the server", () => {
    expect(place).toContain("for update of v");
    expect(place).toContain("order by 1");
    expect(place).toContain("coalesce(v_variant.price_override, v_product.base_price)");
    expect(place).not.toMatch(/\(e ->> 'price'\)/);
  });

  it("rejects a sold-out size outright: there is no pre-order path", () => {
    expect(place).toContain("sold out: %");
    for (const gone of ["preorder", "pre-order", "allocated", "expected_arrival"]) {
      expect(place, gone).not.toContain(gone);
    }
  });

  it("holds stock for 30 minutes and lets unpaid holds expire", () => {
    expect(base).toContain("interval '30 minutes'");
    expect(bodyIn(base, "expire_stale_merch_orders")).toContain("payment_status = 'expired'");
    expect(place).toContain("perform public.expire_stale_merch_orders()");
  });

  it("returns stock on every cancellation, including payment-only updates", () => {
    expect(base).toContain("create trigger merch_orders_restore_on_cancel");
    expect(base).not.toContain("after update of status on public.merch_orders");
    expect(base).toContain("when (new.status = 'cancelled' and old.status <> 'cancelled')");
    expect(bodyIn(interest, "merch_orders_before_update")).toContain("new.payment_status in ('failed', 'refunded', 'expired')");
    expect(bodyIn(interest, "merch_restore_on_cancel")).toContain("stock = stock + v_line.quantity");
  });

  it("records the payment claim without any pre-order step", () => {
    const body = bodyIn(payment, "submit_merch_payment");
    expect(body).toContain("payment_status = 'paid_unverified'");
    expect(body).not.toMatch(/allocated|preorder|awaiting_arrival/);
  });

  it("receiving stock only adds units", () => {
    const body = bodyIn(interest, "receive_merch_stock");
    expect(body).toContain("stock = stock + p_quantity");
    expect(body).not.toMatch(/allocate|preorder/);
  });
});

describe("pre-orders are gone", () => {
  it("drops the pre-order columns, status and allocation function, and refuses to lose paid pre-orders", () => {
    expect(interest).toContain("alter table public.merch_products drop column allow_preorder");
    for (const column of ["is_preorder", "allocated", "promised_arrival"]) {
      expect(interest).toContain(`drop column ${column}`);
    }
    expect(interest).toContain("drop function if exists public.merch_allocate_preorders(uuid)");
    expect(interest).toContain("check (status in ('placed', 'ready', 'collected', 'cancelled'))");
    expect(interest).toContain("unfulfilled pre-orders exist");
  });
});

describe("show interest", () => {
  const show = bodyIn(normalize, "show_merch_interest");

  it("stores interest per size and number, and only staff can read it", () => {
    expect(interest).toContain("create table public.merch_interest");
    expect(interest).toContain("unique (variant_id, mobile)");
    expect(interest).toContain("alter table public.merch_interest enable row level security");
    expect(interest).toContain("revoke all on public.merch_interest from anon, authenticated");
    expect(interest).toContain("grant select, delete on public.merch_interest to authenticated");
    expect(interest).toContain("create policy merch_interest_staff_read");
    expect(interest).toContain("create policy merch_interest_admin_delete");
    // Visitors never write the table directly.
    expect(interest).not.toMatch(/grant [^;]*insert[^;]*public\.merch_interest/);
  });

  it("only accepts sold-out, visible sizes and validates the mobile number", () => {
    expect(show).toContain("if v_variant.stock > 0 then");
    expect(show).toContain("v.is_active and p.is_active");
    expect(show).toContain("not between 10 and 13");
  });

  it("counts a person once however they type their number, and limits spam", () => {
    expect(show).toContain("right(v_digits, 10)");
    expect(show).toContain("on conflict (variant_id, mobile) do nothing");
    expect(show).toContain(">= 10");
    expect(show).toContain("interval '1 day'");
  });

  it("is callable by visitors without exposing the table", () => {
    expect(interest).toContain("grant execute on function public.show_merch_interest(uuid, text, text) to anon, authenticated");
  });

  it("gives the admin per-SKU and per-size counts, counting people not clicks", () => {
    expect(interest).toContain("count(distinct mi.mobile) as interested");
    expect(interest).toContain("'interest', (select count(*) from public.merch_interest mi where mi.variant_id = mv.id)");
  });
});

describe("variant deletion", () => {
  it("refuses to delete a variant that open orders still depend on", () => {
    const body = bodyIn(guard, "merch_variants_guard_delete");
    expect(body).toContain("o.status in ('placed', 'awaiting_arrival', 'ready')");
    expect(body).toContain("raise exception");
    expect(guard).toContain("before delete on public.merch_variants");
  });
});

describe("photos", () => {
  it("restricts uploads to admins in a size- and type-limited public bucket", () => {
    expect(base).toContain("values ('merch', 'merch', true, 5242880");
    expect(base).toContain("array['image/jpeg', 'image/png', 'image/webp']");
    for (const op of ["insert", "update", "delete"]) {
      expect(base).toContain(`create policy merch_photos_admin_${op}`);
    }
    expect(base).not.toMatch(/on storage\.objects for (insert|update|delete) to anon/);
  });

  it("lets admins (and only admins) see merch files, since storage.remove() needs SELECT to delete", () => {
    expect(photoRead).toContain("create policy merch_photos_admin_select");
    expect(photoRead).toContain("for select to authenticated");
    expect(photoRead).toContain("public.has_role(auth.uid(), 'admin')");
    expect(photoRead).not.toContain("to anon");
  });
});

describe("operations", () => {
  it("releases expired holds every minute with pg_cron", () => {
    expect(cron).toContain("create extension if not exists pg_cron");
    expect(cron).toContain("'expire-merch-holds'");
    expect(cron).toContain("'* * * * *'");
    expect(cron).toContain("expire_stale_merch_orders()");
  });
});

describe("loyalty removal", () => {
  it("removes points and streaks but keeps saved checkout details", () => {
    expect(loyalty).toContain("drop function if exists public.handle_order_loyalty()");
    for (const column of ["points", "current_streak", "longest_streak", "last_order_date"]) {
      expect(loyalty).toContain(`drop column if exists ${column}`);
    }
    const profile = bodyIn(loyalty, "handle_order_profile");
    expect(profile).not.toMatch(/points|streak/);
    for (const kept of ["full_name", "mobile", "hostel", "total_orders", "total_spent"]) {
      expect(profile).toContain(kept);
    }
  });
});
