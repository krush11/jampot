import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Security and business rules the database must keep. They are checked against the
 * baseline migration, which is generated from the live database (Postgres' own
 * formatting: upper-case keywords, quoted search paths, fully bracketed checks).
 */
const root = process.cwd();
const migrationsDir = resolve(root, "supabase/migrations");
const baselineName = "20261024100000_baseline.sql";
const sql = readFileSync(resolve(migrationsDir, baselineName), "utf8").toLowerCase();
const seed = readFileSync(resolve(root, "supabase/seed.sql"), "utf8");

/** The text of one `create or replace function public.<name>(` definition. */
const fn = (name: string) => {
  const start = sql.indexOf(`create or replace function public.${name}(`);
  expect(start, `function ${name} exists`).toBeGreaterThan(-1);
  // The body sits between the opening "as $function$" and the closing "$function$".
  const end = sql.indexOf("$function$", sql.indexOf("$function$", start) + "$function$".length);
  expect(end, `end of function ${name}`).toBeGreaterThan(start);
  return sql.slice(start, end);
};

const definerFunctions = [
  "place_order",
  "track_order",
  "place_merch_order",
  "submit_merch_payment",
  "receive_merch_stock",
  "set_merch_arrival",
  "show_merch_interest",
  "expire_stale_merch_orders",
  "set_user_role",
];

describe("migrations", () => {
  it("starts from the single baseline, so a new project is built with one db push", () => {
    const files = readdirSync(migrationsDir).filter((file) => file.endsWith(".sql")).sort();
    expect(files[0]).toBe(baselineName);
  });

  it("creates every table the app uses, with row level security on all of them", () => {
    for (const table of [
      "delivery_settings", "menu_categories", "menu_items", "menu_item_variants", "menu_item_addons", "stock_status",
      "orders", "profiles", "user_roles", "merch_products", "merch_variants", "merch_orders", "merch_order_items",
      "merch_interest", "track_attempts",
    ]) {
      expect(sql, table).toContain(`create table public.${table} (`);
      expect(sql, table).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("sets up realtime, the merch photo bucket and the hold-expiry job", () => {
    for (const table of ["delivery_settings", "stock_status", "orders", "merch_orders"]) {
      expect(sql).toContain(`alter publication supabase_realtime add table public.${table};`);
    }
    expect(sql).toContain("values ('merch', 'merch', true, 5242880, '{image/jpeg,image/png,image/webp}')");
    expect(sql).toContain("create extension if not exists pg_cron");
    expect(sql).toContain("select cron.schedule('expire-merch-holds', '* * * * *', 'select public.expire_stale_merch_orders()');");
  });
});

describe("orders are only written by validated server functions", () => {
  it("runs every customer-facing function as security definer with a pinned search path", () => {
    for (const name of definerFunctions) {
      const body = fn(name);
      expect(body, name).toContain("security definer");
      expect(body, name).toContain("set search_path to 'public', 'pg_temp'");
    }
  });

  it("never lets the browser insert, change or delete orders directly", () => {
    for (const table of ["orders", "merch_orders", "merch_order_items"]) {
      expect(sql, table).not.toMatch(new RegExp(`grant [^;]*\\b(insert|delete)\\b[^;]* on table public\\.${table} to (anon|authenticated)`));
    }
    expect(sql).not.toMatch(/grant [^;]*\bupdate\b[^;]* on table public\.orders to anon/);
    // Staff may change only the two status columns of a merch order.
    expect(sql).toContain("grant update (status, payment_status) on table public.merch_orders to authenticated;");
    expect(sql).toContain("grant select on table public.merch_orders to authenticated;");
  });

  it("prices food on the server from item, variant and add-on ids", () => {
    const body = fn("place_order");
    expect(body).toContain("v.menu_item_id = v_menu.id");
    expect(body).toContain("please choose an option for %");
    expect(body).toContain("a.menu_item_id = v_menu.id");
    expect(body).toContain("(v_price + v_addon_total) * v_quantity");
    expect(body).not.toMatch(/->> 'price'/);
  });

  it("locks merch stock in a fixed order and prices it on the server", () => {
    const body = fn("place_merch_order");
    expect(body).toContain("for update of v");
    expect(body).toContain("coalesce(v_variant.price_override, v_product.base_price)");
    expect(body).toContain("perform public.expire_stale_merch_orders()");
    expect(body).not.toMatch(/\(e ->> 'price'\)|preorder/);
  });

  it("returns stock whenever a merch order is cancelled", () => {
    expect(sql).toContain("create trigger merch_orders_restore_on_cancel after update on public.merch_orders");
    expect(sql).toContain("when (((new.status = 'cancelled'::text) and (old.status <> 'cancelled'::text)))");
    expect(fn("merch_restore_on_cancel")).toContain("stock = stock + v_line.quantity");
  });

  it("keeps stock and quantities in range", () => {
    expect(sql).toContain("check ((stock >= 0))");
    expect(sql).toContain("check (((quantity >= 1) and (quantity <= 10)))");
  });

  it("only tracks an order with its code and the mobile number on it", () => {
    const body = fn("track_order");
    expect(body).toContain("right(regexp_replace(o.customer_mobile, '[^0-9]', '', 'g'), 10) = v_mobile");
    expect(body).toContain("too many lookups");
    expect(sql).toContain("grant execute on function public.track_order(p_code text, p_mobile text) to anon;");
  });
});

describe("only admins change the menu and the merch catalogue", () => {
  it("restricts writes to admins on every catalogue table", () => {
    for (const policy of ["categories_admin_write", "variants_admin_write", "addons_admin_write", "merch_products_admin_write", "merch_variants_admin_write"]) {
      const start = sql.indexOf(`create policy ${policy} `);
      expect(start, policy).toBeGreaterThan(-1);
      expect(sql.slice(start, sql.indexOf(";", start)), policy).toContain("has_role(auth.uid(), 'admin'::app_role)");
    }
  });

  it("hides inactive products from visitors and keeps the SKU overview staff-only", () => {
    expect(sql).toContain("using ((is_active or is_merch_staff()))");
    expect(sql).toContain("create view public.merch_sku_overview with (security_invoker=true) as");
    expect(sql).not.toMatch(/grant [^;]* on table public\.merch_sku_overview to anon/);
  });

  it("lets visitors show interest only through the function", () => {
    expect(sql).not.toMatch(/grant [^;]*\binsert\b[^;]* on table public\.merch_interest/);
    expect(fn("show_merch_interest")).toContain("on conflict (variant_id, mobile) do nothing");
  });

  it("limits merch photo uploads to admins", () => {
    for (const op of ["insert", "update", "delete", "select"]) {
      const start = sql.indexOf(`create policy merch_photos_admin_${op} on storage.objects`);
      expect(start, op).toBeGreaterThan(-1);
      expect(sql.slice(start, sql.indexOf(";", start)), op).toContain("to authenticated");
    }
  });

  it("drops a deleted category's items into Others instead of deleting them", () => {
    expect(sql).toContain("foreign key (category) references menu_categories(id) on update cascade on delete set null");
  });
});

describe("seed data", () => {
  it("loads the menu and merch catalogue in foreign-key order and nothing personal", () => {
    const order = ["menu_categories", "menu_items", "menu_item_variants", "menu_item_addons", "stock_status", "delivery_settings", "merch_products", "merch_variants"]
      .map((table) => seed.indexOf(`insert into public.${table} `));
    expect(order.every((index) => index > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    for (const table of ["orders", "merch_orders", "profiles", "user_roles", "merch_interest"]) {
      expect(seed).not.toContain(`insert into public.${table} `);
    }
  });
});
