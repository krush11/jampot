-- Café Jampot database baseline.
--
-- This single migration creates the whole schema from an empty Supabase project:
-- tables, constraints, indexes, functions, views, triggers, row level security,
-- API privileges, realtime, the merch storage bucket and the scheduled job.
-- It replaces the 24 incremental migrations that built the schema up to 2026-10-24
-- and was generated from the live database, so it matches production exactly.
-- Menu and merch data live in supabase/seed.sql (see DEPLOYMENT.md).

-- Function bodies reference tables and views created later in this file.
set check_function_bodies = false;

-- pg_cron runs the job that releases unpaid merch holds (see the end of this file).
create extension if not exists pg_cron with schema pg_catalog;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.app_role as enum ('admin', 'staff');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.delivery_settings (
  id uuid default gen_random_uuid() not null,
  is_open boolean default true not null,
  updated_at timestamp with time zone default now() not null,
  updated_by uuid,
  admin_override boolean default false not null,
  dine_in_only boolean default false not null
);

create table public.menu_categories (
  id text not null,
  name text not null,
  icon text default ''::text not null,
  menu text default 'jampot'::text not null,
  station text default 'B'::text not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.menu_item_addons (
  id uuid default gen_random_uuid() not null,
  menu_item_id uuid not null,
  name text not null,
  price numeric(10,2) not null,
  is_veg boolean default true not null,
  is_available boolean default true not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.menu_item_variants (
  id uuid default gen_random_uuid() not null,
  menu_item_id uuid not null,
  name text not null,
  price numeric(10,2) not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.menu_items (
  id uuid default gen_random_uuid() not null,
  name text not null,
  price numeric default 0 not null,
  category text,
  is_veg boolean default true not null,
  is_available boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.merch_interest (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  variant_id uuid not null,
  name text,
  mobile text not null,
  created_at timestamp with time zone default now() not null
);

create table public.merch_order_items (
  id uuid default gen_random_uuid() not null,
  order_id uuid not null,
  product_id uuid,
  variant_id uuid,
  product_name text not null,
  variant_label text not null,
  unit_price numeric(10,2) not null,
  quantity integer not null
);

create table public.merch_orders (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  customer_name text not null,
  customer_mobile text not null,
  customer_email text,
  customer_note text,
  total_amount numeric(10,2) default 0 not null,
  status text default 'placed'::text not null,
  payment_status text default 'awaiting_payment'::text not null,
  payment_method text default 'upi'::text not null,
  payment_ref text,
  reserved_until timestamp with time zone not null,
  payment_verified_at timestamp with time zone,
  payment_verified_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  status_updated_at timestamp with time zone default now() not null
);

create table public.merch_products (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  description text,
  base_price numeric(10,2) not null,
  image_paths text[] default '{}'::text[] not null,
  is_active boolean default true not null,
  expected_arrival date,
  arrival_note text,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.merch_variants (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  label text not null,
  price_override numeric(10,2),
  stock integer default 0 not null,
  is_active boolean default true not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.orders (
  id uuid default gen_random_uuid() not null,
  hostel_name text not null,
  items jsonb not null,
  total_amount numeric(10,2) not null,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  user_id uuid,
  customer_name text not null,
  customer_mobile text not null,
  subtotal numeric default 0 not null,
  delivery_fee numeric default 0 not null,
  customer_email text,
  payment_method text,
  payment_ref text,
  payment_status text default 'unpaid'::text not null,
  order_mode text default 'pickup'::text not null,
  scheduled_for timestamp with time zone,
  gst numeric default 0 not null,
  kitchen_eta integer,
  customer_note text,
  updated_at timestamp with time zone default now() not null,
  status_updated_at timestamp with time zone default now() not null,
  payment_verified_at timestamp with time zone,
  payment_verified_by uuid
);

create table public.profiles (
  id uuid not null,
  email text,
  full_name text,
  mobile text,
  hostel text,
  total_spent numeric default 0 not null,
  total_orders integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.stock_status (
  id uuid default gen_random_uuid() not null,
  item_id text not null,
  item_name text not null,
  is_available boolean default true not null,
  updated_at timestamp with time zone default now() not null,
  updated_by uuid
);

create table public.track_attempts (
  mobile text not null,
  attempted_at timestamp with time zone default now() not null
);

create table public.user_roles (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  role app_role not null,
  created_at timestamp with time zone default now() not null
);


-- ---------------------------------------------------------------------------
-- Primary keys, unique and check constraints
-- ---------------------------------------------------------------------------

alter table only public.delivery_settings add constraint delivery_settings_pkey PRIMARY KEY (id);
alter table only public.menu_categories add constraint menu_categories_icon_check CHECK ((char_length(icon) <= 8));
alter table only public.menu_categories add constraint menu_categories_id_check CHECK (((id ~ '^[a-z0-9][a-z0-9-]{0,59}$'::text) AND (id <> 'others'::text) AND (id <> 'all'::text)));
alter table only public.menu_categories add constraint menu_categories_menu_check CHECK ((menu = ANY (ARRAY['jampot'::text, 'bistro'::text])));
alter table only public.menu_categories add constraint menu_categories_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 1) AND (char_length(TRIM(BOTH FROM name)) <= 40)));
alter table only public.menu_categories add constraint menu_categories_pkey PRIMARY KEY (id);
alter table only public.menu_categories add constraint menu_categories_station_check CHECK ((station = ANY (ARRAY['A'::text, 'B'::text])));
alter table only public.menu_item_addons add constraint menu_item_addons_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 1) AND (char_length(TRIM(BOTH FROM name)) <= 60)));
alter table only public.menu_item_addons add constraint menu_item_addons_pkey PRIMARY KEY (id);
alter table only public.menu_item_addons add constraint menu_item_addons_price_check CHECK ((price >= (0)::numeric));
alter table only public.menu_item_variants add constraint menu_item_variants_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 1) AND (char_length(TRIM(BOTH FROM name)) <= 40)));
alter table only public.menu_item_variants add constraint menu_item_variants_pkey PRIMARY KEY (id);
alter table only public.menu_item_variants add constraint menu_item_variants_price_check CHECK ((price > (0)::numeric));
alter table only public.menu_items add constraint menu_items_pkey PRIMARY KEY (id);
alter table only public.merch_interest add constraint merch_interest_mobile_check CHECK ((mobile ~ '^[0-9]{10,13}$'::text));
alter table only public.merch_interest add constraint merch_interest_name_check CHECK (((name IS NULL) OR (char_length(name) <= 80)));
alter table only public.merch_interest add constraint merch_interest_pkey PRIMARY KEY (id);
alter table only public.merch_interest add constraint merch_interest_variant_id_mobile_key UNIQUE (variant_id, mobile);
alter table only public.merch_order_items add constraint merch_order_items_pkey PRIMARY KEY (id);
alter table only public.merch_order_items add constraint merch_order_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 10)));
alter table only public.merch_order_items add constraint merch_order_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
alter table only public.merch_orders add constraint merch_orders_customer_email_check CHECK (((customer_email IS NULL) OR (char_length(customer_email) <= 254)));
alter table only public.merch_orders add constraint merch_orders_customer_mobile_check CHECK ((customer_mobile ~ '^[0-9]{10,13}$'::text));
alter table only public.merch_orders add constraint merch_orders_customer_name_check CHECK (((char_length(TRIM(BOTH FROM customer_name)) >= 2) AND (char_length(TRIM(BOTH FROM customer_name)) <= 80)));
alter table only public.merch_orders add constraint merch_orders_customer_note_check CHECK (((customer_note IS NULL) OR (char_length(customer_note) <= 500)));
alter table only public.merch_orders add constraint merch_orders_payment_method_check CHECK ((payment_method = 'upi'::text));
alter table only public.merch_orders add constraint merch_orders_payment_ref_check CHECK (((payment_ref IS NULL) OR (char_length(payment_ref) <= 50)));
alter table only public.merch_orders add constraint merch_orders_payment_status_check CHECK ((payment_status = ANY (ARRAY['awaiting_payment'::text, 'paid_unverified'::text, 'paid'::text, 'failed'::text, 'refunded'::text, 'expired'::text])));
alter table only public.merch_orders add constraint merch_orders_pkey PRIMARY KEY (id);
alter table only public.merch_orders add constraint merch_orders_status_check CHECK ((status = ANY (ARRAY['placed'::text, 'ready'::text, 'collected'::text, 'cancelled'::text])));
alter table only public.merch_orders add constraint merch_orders_total_amount_check CHECK ((total_amount >= (0)::numeric));
alter table only public.merch_products add constraint merch_products_arrival_note_check CHECK (((arrival_note IS NULL) OR (char_length(arrival_note) <= 300)));
alter table only public.merch_products add constraint merch_products_base_price_check CHECK ((base_price >= (0)::numeric));
alter table only public.merch_products add constraint merch_products_description_check CHECK (((description IS NULL) OR (char_length(description) <= 2000)));
alter table only public.merch_products add constraint merch_products_image_paths_check CHECK ((cardinality(image_paths) <= 10));
alter table only public.merch_products add constraint merch_products_name_check CHECK (((char_length(TRIM(BOTH FROM name)) >= 2) AND (char_length(TRIM(BOTH FROM name)) <= 120)));
alter table only public.merch_products add constraint merch_products_pkey PRIMARY KEY (id);
alter table only public.merch_products add constraint merch_products_slug_check CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 80)));
alter table only public.merch_products add constraint merch_products_slug_key UNIQUE (slug);
alter table only public.merch_variants add constraint merch_variants_label_check CHECK (((char_length(TRIM(BOTH FROM label)) >= 1) AND (char_length(TRIM(BOTH FROM label)) <= 60)));
alter table only public.merch_variants add constraint merch_variants_pkey PRIMARY KEY (id);
alter table only public.merch_variants add constraint merch_variants_price_override_check CHECK (((price_override IS NULL) OR (price_override >= (0)::numeric)));
alter table only public.merch_variants add constraint merch_variants_product_id_label_key UNIQUE (product_id, label);
alter table only public.merch_variants add constraint merch_variants_stock_check CHECK ((stock >= 0));
alter table only public.orders add constraint orders_amounts_check CHECK (((subtotal >= (0)::numeric) AND (gst >= (0)::numeric) AND (delivery_fee >= (0)::numeric) AND (total_amount >= (0)::numeric))) NOT VALID;
alter table only public.orders add constraint orders_mode_check CHECK ((order_mode = ANY (ARRAY['pickup'::text, 'dine_in'::text, 'delivery'::text]))) NOT VALID;
alter table only public.orders add constraint orders_payment_method_check CHECK (((payment_method IS NULL) OR (payment_method = ANY (ARRAY['upi'::text, 'counter'::text])))) NOT VALID;
alter table only public.orders add constraint orders_payment_status_check CHECK ((payment_status = ANY (ARRAY['unpaid'::text, 'paid_unverified'::text, 'paid'::text, 'failed'::text, 'refunded'::text]))) NOT VALID;
alter table only public.orders add constraint orders_pkey PRIMARY KEY (id);
alter table only public.orders add constraint orders_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'preparing'::text, 'ready'::text, 'completed'::text, 'cancelled'::text]))) NOT VALID;
alter table only public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table only public.stock_status add constraint stock_status_item_id_key UNIQUE (item_id);
alter table only public.stock_status add constraint stock_status_pkey PRIMARY KEY (id);
alter table only public.user_roles add constraint user_roles_pkey PRIMARY KEY (id);
alter table only public.user_roles add constraint user_roles_user_id_role_key UNIQUE (user_id, role);

-- ---------------------------------------------------------------------------
-- Foreign keys
-- ---------------------------------------------------------------------------

alter table only public.delivery_settings add constraint delivery_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
alter table only public.menu_item_addons add constraint menu_item_addons_menu_item_id_fkey FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
alter table only public.menu_item_variants add constraint menu_item_variants_menu_item_id_fkey FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE;
alter table only public.menu_items add constraint menu_items_category_fkey FOREIGN KEY (category) REFERENCES menu_categories(id) ON UPDATE CASCADE ON DELETE SET NULL;
alter table only public.merch_interest add constraint merch_interest_product_id_fkey FOREIGN KEY (product_id) REFERENCES merch_products(id) ON DELETE CASCADE;
alter table only public.merch_interest add constraint merch_interest_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES merch_variants(id) ON DELETE CASCADE;
alter table only public.merch_order_items add constraint merch_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES merch_orders(id) ON DELETE CASCADE;
alter table only public.merch_order_items add constraint merch_order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES merch_products(id) ON DELETE SET NULL;
alter table only public.merch_order_items add constraint merch_order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES merch_variants(id) ON DELETE SET NULL;
alter table only public.merch_orders add constraint merch_orders_payment_verified_by_fkey FOREIGN KEY (payment_verified_by) REFERENCES auth.users(id);
alter table only public.merch_orders add constraint merch_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table only public.merch_variants add constraint merch_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES merch_products(id) ON DELETE CASCADE;
alter table only public.orders add constraint orders_payment_verified_by_fkey FOREIGN KEY (payment_verified_by) REFERENCES auth.users(id);
alter table only public.orders add constraint orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
alter table only public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table only public.stock_status add constraint stock_status_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
alter table only public.user_roles add constraint user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

CREATE UNIQUE INDEX menu_categories_name_uidx ON public.menu_categories USING btree (menu, lower(TRIM(BOTH FROM name)));
CREATE INDEX menu_categories_order_idx ON public.menu_categories USING btree (menu, sort_order);
CREATE INDEX menu_item_addons_item_idx ON public.menu_item_addons USING btree (menu_item_id, sort_order);
CREATE UNIQUE INDEX menu_item_addons_name_uidx ON public.menu_item_addons USING btree (menu_item_id, lower(TRIM(BOTH FROM name)));
CREATE INDEX menu_item_variants_item_idx ON public.menu_item_variants USING btree (menu_item_id, sort_order);
CREATE UNIQUE INDEX menu_item_variants_name_uidx ON public.menu_item_variants USING btree (menu_item_id, lower(TRIM(BOTH FROM name)));
CREATE INDEX menu_items_available_idx ON public.menu_items USING btree (is_available, category);
CREATE INDEX menu_items_category_idx ON public.menu_items USING btree (category);
CREATE INDEX merch_interest_mobile_idx ON public.merch_interest USING btree (mobile, created_at DESC);
CREATE INDEX merch_interest_product_idx ON public.merch_interest USING btree (product_id, created_at DESC);
CREATE INDEX merch_order_items_order_idx ON public.merch_order_items USING btree (order_id);
CREATE INDEX merch_order_items_product_idx ON public.merch_order_items USING btree (product_id) WHERE (product_id IS NOT NULL);
CREATE INDEX merch_order_items_variant_idx ON public.merch_order_items USING btree (variant_id) WHERE (variant_id IS NOT NULL);
CREATE INDEX merch_orders_created_idx ON public.merch_orders USING btree (created_at DESC);
CREATE INDEX merch_orders_holds_idx ON public.merch_orders USING btree (reserved_until) WHERE (payment_status = 'awaiting_payment'::text);
CREATE INDEX merch_orders_mobile_idx ON public.merch_orders USING btree (customer_mobile, created_at DESC);
CREATE INDEX merch_orders_payment_idx ON public.merch_orders USING btree (payment_status, created_at DESC);
CREATE INDEX merch_orders_user_idx ON public.merch_orders USING btree (user_id) WHERE (user_id IS NOT NULL);
CREATE INDEX merch_products_active_sort_idx ON public.merch_products USING btree (is_active, sort_order);
CREATE INDEX merch_variants_product_idx ON public.merch_variants USING btree (product_id, sort_order);
CREATE INDEX orders_created_at_idx ON public.orders USING btree (created_at DESC);
CREATE INDEX orders_customer_mobile_idx ON public.orders USING btree (customer_mobile, created_at DESC);
CREATE INDEX orders_payment_status_idx ON public.orders USING btree (payment_status, created_at DESC);
CREATE INDEX orders_scheduled_for_idx ON public.orders USING btree (scheduled_for) WHERE (scheduled_for IS NOT NULL);
CREATE INDEX orders_status_created_at_idx ON public.orders USING btree (status, created_at DESC);
CREATE INDEX track_attempts_mobile_idx ON public.track_attempts USING btree (mobile, attempted_at DESC);

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.expire_stale_merch_orders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_count integer;
begin
  with stale as (
    select o.id
    from public.merch_orders o
    where o.payment_status = 'awaiting_payment'
      and o.reserved_until < now()
    for update skip locked
  )
  update public.merch_orders o
  set payment_status = 'expired'
  from stale
  where o.id = stale.id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.get_all_users_with_roles()
 RETURNS TABLE(user_id uuid, email text, role app_role, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select au.id, au.email::text, ur.role, au.created_at
  from auth.users au
  join public.user_roles ur on ur.user_id = au.id
  where public.has_role(auth.uid(), 'admin')
  order by au.created_at desc;
$function$
;

CREATE OR REPLACE FUNCTION public.get_pending_users()
 RETURNS TABLE(user_id uuid, email text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select au.id, au.email::text, au.created_at
  from auth.users au
  where au.raw_user_meta_data ->> 'account_type' = 'owner_access'
    and not exists (select 1 from public.user_roles ur where ur.user_id = au.id)
    and public.has_role(auth.uid(), 'admin')
  order by au.created_at desc;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_order_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.user_id is null then
    return new;
  end if;

  insert into public.profiles (id) values (new.user_id) on conflict (id) do nothing;

  update public.profiles set
    total_spent  = total_spent + new.total_amount,
    total_orders = total_orders + 1,
    full_name    = coalesce(nullif(new.customer_name, ''), full_name),
    mobile       = coalesce(nullif(new.customer_mobile, ''), mobile),
    hostel       = coalesce(nullif(new.hostel_name, ''), hostel),
    email        = coalesce(email, new.customer_email),
    updated_at   = now()
  where id = new.user_id;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$function$
;

CREATE OR REPLACE FUNCTION public.is_merch_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff');
$function$
;

CREATE OR REPLACE FUNCTION public.menu_item_variants_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if (select count(*) from public.menu_item_variants where menu_item_id = new.menu_item_id and id <> new.id) >= 8 then
    raise exception 'An item can have at most 8 variants';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.merch_orders_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.updated_at := now();

  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened';
  end if;

  -- Failed, refunded and expired payments release the order (and its stock).
  if new.payment_status in ('failed', 'refunded', 'expired') then
    new.status := 'cancelled';
  end if;

  if new.status is distinct from old.status then
    new.status_updated_at := now();
  end if;

  if new.payment_status is distinct from old.payment_status then
    new.payment_verified_at := case when new.payment_status in ('paid', 'failed', 'refunded') then now() else null end;
    new.payment_verified_by := case when new.payment_status in ('paid', 'failed', 'refunded') then auth.uid() else null end;
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.merch_restore_on_cancel()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_line record;
begin
  for v_line in
    select i.variant_id, i.quantity
    from public.merch_order_items i
    where i.order_id = new.id and i.variant_id is not null
    order by i.variant_id
  loop
    update public.merch_variants set stock = stock + v_line.quantity where id = v_line.variant_id;
  end loop;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.merch_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.updated_at := now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.merch_variants_guard_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if exists (
    select 1
    from public.merch_order_items i
    join public.merch_orders o on o.id = i.order_id
    where i.variant_id = old.id
      and o.status in ('placed', 'awaiting_arrival', 'ready')
  ) then
    raise exception 'This variant has open orders. Hide it instead, or finish or cancel those orders first.';
  end if;
  return old;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.place_merch_order(p_customer_name text, p_customer_mobile text, p_customer_email text, p_customer_note text, p_items jsonb)
 RETURNS TABLE(order_id uuid, total_amount numeric, reserved_until timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  v_line record;
  v_variant public.merch_variants%rowtype;
  v_product public.merch_products%rowtype;
  v_mobile text;
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_total numeric := 0;
  v_unit numeric;
  v_reserved timestamptz := now() + interval '30 minutes';
begin
  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 80 then
    raise exception 'Please enter a valid customer name';
  end if;

  v_mobile := regexp_replace(coalesce(p_customer_mobile, ''), '[^0-9]', '', 'g');
  if char_length(v_mobile) not between 10 and 13 then
    raise exception 'Please enter a valid mobile number';
  end if;

  if p_customer_email is not null and (
    char_length(p_customer_email) > 254 or
    p_customer_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$'
  ) then
    raise exception 'Please enter a valid email address';
  end if;

  if char_length(coalesce(p_customer_note, '')) > 500 then
    raise exception 'Note is too long';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'Order must contain between 1 and 20 items';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
      or (e ->> 'variant_id') is null
      or (e ->> 'variant_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or (e ->> 'quantity') is null
      or (e ->> 'quantity') !~ '^[0-9]{1,3}$'
  ) then
    raise exception 'Invalid item';
  end if;

  perform public.expire_stale_merch_orders();

  -- Abuse controls that work for guests: no order bursts, and no hoarding
  -- stock with several unpaid holds.
  if (
    select count(*) from public.merch_orders o
    where o.customer_mobile = v_mobile and o.created_at > now() - interval '5 minutes'
  ) >= 3 then
    raise exception 'Too many recent orders. Please wait a few minutes.';
  end if;

  if (
    select count(*) from public.merch_orders o
    where o.customer_mobile = v_mobile and o.payment_status = 'awaiting_payment'
  ) >= 2 then
    raise exception 'You already have an order awaiting payment. Please complete or wait for it to expire.';
  end if;

  insert into public.merch_orders (
    user_id, customer_name, customer_mobile, customer_email, customer_note, reserved_until
  ) values (
    v_user_id,
    trim(p_customer_name),
    v_mobile,
    nullif(lower(trim(coalesce(p_customer_email, ''))), ''),
    nullif(trim(coalesce(p_customer_note, '')), ''),
    v_reserved
  ) returning id into v_order_id;

  -- Sorted by variant id so concurrent orders lock rows in the same order.
  for v_line in
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if v_line.quantity not between 1 and 10 then
      raise exception 'Invalid item quantity';
    end if;

    select v.* into v_variant
    from public.merch_variants v
    join public.merch_products p on p.id = v.product_id
    where v.id = v_line.variant_id and v.is_active and p.is_active
    for update of v;

    if not found then
      raise exception 'One of the items is no longer available';
    end if;

    select * into v_product from public.merch_products p where p.id = v_variant.product_id;
    v_unit := coalesce(v_variant.price_override, v_product.base_price);

    if v_variant.stock >= v_line.quantity then
      update public.merch_variants set stock = stock - v_line.quantity where id = v_variant.id;
    elsif v_variant.stock > 0 then
      raise exception 'Only % left of % (%)', v_variant.stock, v_product.name, v_variant.label;
    else
      raise exception 'Sold out: % (%)', v_product.name, v_variant.label;
    end if;

    insert into public.merch_order_items (
      order_id, product_id, variant_id, product_name, variant_label, unit_price, quantity
    ) values (
      v_order_id, v_product.id, v_variant.id, v_product.name, v_variant.label, v_unit, v_line.quantity
    );

    v_total := v_total + v_unit * v_line.quantity;
  end loop;

  update public.merch_orders o set total_amount = v_total where o.id = v_order_id;

  return query select v_order_id, v_total, v_reserved;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.place_order(p_customer_name text, p_customer_mobile text, p_items jsonb, p_customer_email text DEFAULT NULL::text, p_customer_note text DEFAULT NULL::text, p_hostel_name text DEFAULT NULL::text, p_order_mode text DEFAULT 'pickup'::text, p_scheduled_for timestamp with time zone DEFAULT NULL::timestamp with time zone, p_payment_method text DEFAULT 'counter'::text, p_payment_ref text DEFAULT NULL::text, p_kitchen_eta integer DEFAULT NULL::integer)
 RETURNS TABLE(order_id uuid, subtotal numeric, gst numeric, delivery_fee numeric, total_amount numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_line jsonb;
  v_base_id uuid;
  v_variant_id uuid;
  v_variant public.menu_item_variants%rowtype;
  v_has_variants boolean;
  v_quantity integer;
  v_price numeric;
  v_name text;
  v_subtotal numeric := 0;
  v_gst numeric := 0;
  v_delivery_fee numeric := 0;
  v_total numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_menu public.menu_items%rowtype;
  v_addon record;
  v_addon_ids uuid[];
  v_addons jsonb;
  v_addon_total numeric;
  v_delivery public.delivery_settings%rowtype;
  v_order_id uuid;
  v_mobile text;
  v_user_id uuid := auth.uid();
begin
  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 80 then
    raise exception 'Please enter a valid customer name';
  end if;

  v_mobile := regexp_replace(coalesce(p_customer_mobile, ''), '[^0-9]', '', 'g');
  if char_length(v_mobile) not between 10 and 13 then
    raise exception 'Please enter a valid mobile number';
  end if;

  if p_customer_email is not null and (
    char_length(p_customer_email) > 254 or
    p_customer_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$'
  ) then
    raise exception 'Please enter a valid email address';
  end if;

  if char_length(coalesce(p_customer_note, '')) > 500 then
    raise exception 'Kitchen note is too long';
  end if;

  if p_order_mode not in ('pickup', 'dine_in', 'delivery') then
    raise exception 'Invalid order mode';
  end if;

  if p_payment_method not in ('upi', 'counter') then
    raise exception 'Invalid payment method';
  end if;

  if p_payment_ref is not null and char_length(trim(p_payment_ref)) > 50 then
    raise exception 'Payment reference is too long';
  end if;

  if p_scheduled_for is not null and (
    p_scheduled_for < now() + interval '30 minutes' or
    p_scheduled_for > now() + interval '7 days'
  ) then
    raise exception 'Scheduled time must be between 30 minutes and 7 days from now';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Order must contain between 1 and 30 items';
  end if;

  if p_order_mode = 'delivery' and char_length(trim(coalesce(p_hostel_name, ''))) not between 2 and 100 then
    raise exception 'Please select a delivery location';
  end if;

  select * into v_delivery from public.delivery_settings order by updated_at desc limit 1;
  if found then
    if p_order_mode in ('pickup', 'delivery') and not v_delivery.is_open then
      raise exception 'Online ordering is currently closed';
    end if;
    if p_order_mode = 'dine_in' and not (v_delivery.is_open or v_delivery.dine_in_only) then
      raise exception 'The café is currently closed';
    end if;
  end if;

  -- Lightweight abuse control that works for guests without trusting headers.
  if (
    select count(*)
    from public.orders
    where customer_mobile = v_mobile
      and created_at > now() - interval '5 minutes'
  ) >= 3 then
    raise exception 'Too many recent orders. Please wait a few minutes.';
  end if;

  for v_line in select value from jsonb_array_elements(p_items)
  loop
    -- Old browser tabs still send "<id>-small" / "<id>-large"; those no longer parse.
    begin
      v_base_id := (v_line ->> 'id')::uuid;
      v_quantity := (v_line ->> 'quantity')::integer;
      v_variant_id := nullif(v_line ->> 'variantId', '')::uuid;
    exception when others then
      raise exception 'The menu has changed. Please refresh the page and try again.';
    end;

    if v_quantity not between 1 and 20 then
      raise exception 'Invalid item quantity';
    end if;

    select m.* into v_menu
    from public.menu_items m
    where m.id = v_base_id
      and m.is_available = true
      and coalesce((
        select s.is_available from public.stock_status s where s.item_id = m.id::text
      ), true) = true;

    if not found then
      raise exception 'A selected item is no longer available';
    end if;

    -- An item with variants is sold only as one of its variants; one without is sold at its own price.
    select exists (select 1 from public.menu_item_variants v where v.menu_item_id = v_menu.id)
    into v_has_variants;

    v_name := v_menu.name;
    if v_has_variants then
      if v_variant_id is null then
        raise exception 'Please choose an option for %', v_menu.name;
      end if;
      select * into v_variant
      from public.menu_item_variants v
      where v.id = v_variant_id and v.menu_item_id = v_menu.id;
      if not found then
        raise exception 'That option is no longer available for %. Please refresh the page.', v_menu.name;
      end if;
      v_price := v_variant.price;
      v_name := v_menu.name || ' (' || v_variant.name || ')';
    else
      if v_variant_id is not null then
        raise exception 'The menu has changed. Please refresh the page and try again.';
      end if;
      v_price := v_menu.price;
    end if;

    if v_price is null or v_price <= 0 then
      raise exception '% cannot be ordered online', v_menu.name;
    end if;

    -- Customisations: optional add-ons that belong to THIS item. The browser sends
    -- ids only; names and prices come from the database.
    v_addons := '[]'::jsonb;
    v_addon_total := 0;
    if v_line -> 'addons' is not null and jsonb_typeof(v_line -> 'addons') <> 'null' then
      if jsonb_typeof(v_line -> 'addons') <> 'array' or jsonb_array_length(v_line -> 'addons') > 10 then
        raise exception 'Invalid add-ons for %', v_menu.name;
      end if;

      begin
        select coalesce(array_agg(distinct (a #>> '{}')::uuid), '{}'::uuid[])
        into v_addon_ids
        from jsonb_array_elements(v_line -> 'addons') a;
      exception when others then
        raise exception 'Invalid add-ons for %', v_menu.name;
      end;

      for v_addon in
        select a.id, a.name, a.price, a.is_veg
        from public.menu_item_addons a
        where a.id = any(v_addon_ids)
          and a.menu_item_id = v_menu.id
          and a.is_available = true
        order by a.sort_order, a.name
      loop
        v_addons := v_addons || jsonb_build_array(jsonb_build_object(
          'id', v_addon.id, 'name', v_addon.name, 'price', v_addon.price, 'isVeg', v_addon.is_veg
        ));
        v_addon_total := v_addon_total + v_addon.price;
      end loop;

      if jsonb_array_length(v_addons) <> coalesce(array_length(v_addon_ids, 1), 0) then
        raise exception 'An add-on for % is no longer available', v_menu.name;
      end if;
    end if;

    v_subtotal := v_subtotal + ((v_price + v_addon_total) * v_quantity);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_menu.id::text || coalesce('-' || v_variant_id::text, ''),
      'menuItemId', v_menu.id,
      'variantId', case when v_has_variants then v_variant_id else null end,
      'variantName', case when v_has_variants then v_variant.name else null end,
      'name', v_name,
      'price', v_price + v_addon_total,
      'basePrice', v_price,
      'addons', v_addons,
      'quantity', v_quantity,
      'isVeg', v_menu.is_veg,
      'category', v_menu.category
    ));
  end loop;

  v_gst := round(v_subtotal * 0.05);
  v_delivery_fee := case when p_order_mode = 'delivery' then 20 else 0 end;
  v_total := v_subtotal + v_gst + v_delivery_fee;

  insert into public.orders (
    customer_name,
    customer_mobile,
    customer_email,
    customer_note,
    hostel_name,
    items,
    subtotal,
    gst,
    delivery_fee,
    total_amount,
    status,
    user_id,
    order_mode,
    scheduled_for,
    kitchen_eta,
    payment_method,
    payment_ref,
    payment_status
  ) values (
    trim(p_customer_name),
    v_mobile,
    nullif(lower(trim(coalesce(p_customer_email, ''))), ''),
    nullif(trim(coalesce(p_customer_note, '')), ''),
    case
      when p_order_mode = 'delivery' then trim(p_hostel_name)
      when p_order_mode = 'dine_in' then 'Dine-in'
      else 'Pickup'
    end,
    v_items,
    v_subtotal,
    v_gst,
    v_delivery_fee,
    v_total,
    'pending',
    v_user_id,
    p_order_mode,
    p_scheduled_for,
    greatest(0, least(coalesce(p_kitchen_eta, 0), 180)),
    p_payment_method,
    nullif(trim(coalesce(p_payment_ref, '')), ''),
    case when p_payment_method = 'upi' then 'paid_unverified' else 'unpaid' end
  ) returning id into v_order_id;

  return query select v_order_id, v_subtotal, v_gst, v_delivery_fee, v_total;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.receive_merch_stock(p_variant_id uuid, p_quantity integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_stock integer;
begin
  if not public.is_merch_staff() then
    raise exception 'Staff access required';
  end if;

  if p_quantity is null or p_quantity not between 1 and 100000 then
    raise exception 'Quantity must be between 1 and 100000';
  end if;

  update public.merch_variants set stock = stock + p_quantity where id = p_variant_id returning stock into v_stock;
  if not found then
    raise exception 'Variant not found';
  end if;

  return v_stock;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_merch_arrival(p_product_id uuid, p_expected_arrival date, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.is_merch_staff() then
    raise exception 'Staff access required';
  end if;

  if char_length(coalesce(p_note, '')) > 300 then
    raise exception 'Note is too long';
  end if;

  update public.merch_products
  set expected_arrival = p_expected_arrival,
      arrival_note = nullif(trim(coalesce(p_note, '')), '')
  where id = p_product_id;

  if not found then
    raise exception 'Product not found';
  end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_user_role(p_user_id uuid, p_role app_role DEFAULT NULL::app_role)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Admin access required';
  end if;

  if p_user_id = auth.uid() and p_role is null and (
    select count(*) from public.user_roles where role = 'admin'
  ) <= 1 then
    raise exception 'The last admin cannot remove their own access';
  end if;

  delete from public.user_roles where user_id = p_user_id;
  if p_role is not null then
    insert into public.user_roles (user_id, role) values (p_user_id, p_role);
  end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.show_merch_interest(p_variant_id uuid, p_mobile text, p_name text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_digits text := regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g');
  v_mobile text;
  v_variant public.merch_variants%rowtype;
  v_inserted integer;
begin
  if char_length(v_digits) not between 10 and 13 then
    raise exception 'Please enter a valid mobile number';
  end if;
  v_mobile := right(v_digits, 10);

  if char_length(trim(coalesce(p_name, ''))) > 80 then
    raise exception 'Name is too long';
  end if;

  select v.* into v_variant
  from public.merch_variants v
  join public.merch_products p on p.id = v.product_id
  where v.id = p_variant_id and v.is_active and p.is_active;

  if not found then
    raise exception 'This item is no longer available';
  end if;

  if v_variant.stock > 0 then
    raise exception 'This one is back in stock, so you can order it now';
  end if;

  -- Abuse control that works for guests: a number can show interest in a
  -- limited number of items per day.
  if (
    select count(*) from public.merch_interest i
    where i.mobile = v_mobile and i.created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'You have shown interest in a lot of items today. Please try again tomorrow.';
  end if;

  insert into public.merch_interest (product_id, variant_id, name, mobile)
  values (v_variant.product_id, v_variant.id, nullif(trim(coalesce(p_name, '')), ''), v_mobile)
  on conflict (variant_id, mobile) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.submit_merch_payment(p_order_id uuid, p_mobile text, p_payment_ref text DEFAULT NULL::text)
 RETURNS TABLE(payment_status text, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
declare
  v_order public.merch_orders%rowtype;
  v_ref text := nullif(trim(coalesce(p_payment_ref, '')), '');
begin
  if v_ref is not null and v_ref !~ '^[0-9]{12}$' then
    raise exception 'The UPI reference must be 12 digits';
  end if;

  perform public.expire_stale_merch_orders();

  select * into v_order
  from public.merch_orders o
  where o.id = p_order_id
    and o.customer_mobile = regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g')
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.payment_status in ('paid_unverified', 'paid') then
    return query select v_order.payment_status, v_order.status;
    return;
  end if;

  if v_order.payment_status <> 'awaiting_payment' then
    raise exception 'This order is no longer open. If you have already paid, please contact the café with your order code.';
  end if;

  update public.merch_orders o
  set payment_status = 'paid_unverified',
      payment_ref = coalesce(v_ref, o.payment_ref)
  where o.id = v_order.id;

  return query select o.payment_status, o.status from public.merch_orders o where o.id = v_order.id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.touch_order_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    new.status_updated_at := now();
  end if;
  if new.payment_status is distinct from old.payment_status then
    new.payment_verified_at := case when new.payment_status in ('paid', 'failed', 'refunded') then now() else null end;
    new.payment_verified_by := case when new.payment_status in ('paid', 'failed', 'refunded') then auth.uid() else null end;
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.track_order(p_code text, p_mobile text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_kind text;
  v_hex text;
  v_mobile text := right(regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g'), 10);
  v_food public.orders%rowtype;
  v_merch public.merch_orders%rowtype;
begin
  if char_length(v_mobile) <> 10 then
    return null;
  end if;

  delete from public.track_attempts where attempted_at < now() - interval '1 hour';
  if (
    select count(*) from public.track_attempts
    where mobile = v_mobile and attempted_at > now() - interval '1 minute'
  ) >= 10 then
    raise exception 'Too many lookups. Please wait a minute and try again.';
  end if;
  insert into public.track_attempts (mobile) values (v_mobile);

  -- "F" + 8 hex characters, or "M" + 8 hex characters. Anything else is a plain miss.
  if v_clean !~ '^[FM][0-9A-F]{8}$' then
    return null;
  end if;
  v_kind := left(v_clean, 1);
  v_hex := lower(substr(v_clean, 2));

  if v_kind = 'F' then
    select * into v_food
    from public.orders o
    where o.id::text like v_hex || '%'
      and right(regexp_replace(o.customer_mobile, '[^0-9]', '', 'g'), 10) = v_mobile
    order by o.created_at desc
    limit 1;

    if not found then
      return null;
    end if;

    return jsonb_build_object(
      'kind', 'food',
      'code', 'F-' || upper(left(v_food.id::text, 8)),
      'status', v_food.status,
      'payment_status', v_food.payment_status,
      'payment_method', v_food.payment_method,
      'order_mode', v_food.order_mode,
      'hostel_name', case when v_food.order_mode = 'delivery' then v_food.hostel_name else null end,
      'scheduled_for', v_food.scheduled_for,
      'kitchen_eta', v_food.kitchen_eta,
      'created_at', v_food.created_at,
      'status_updated_at', v_food.status_updated_at,
      'total_amount', v_food.total_amount,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', i ->> 'name',
          'quantity', (i ->> 'quantity')::integer,
          'price', (i ->> 'price')::numeric,
          'addons', coalesce((select jsonb_agg(a ->> 'name') from jsonb_array_elements(coalesce(i -> 'addons', '[]'::jsonb)) a), '[]'::jsonb)
        ))
        from jsonb_array_elements(v_food.items) i
      ), '[]'::jsonb)
    );
  end if;

  select * into v_merch
  from public.merch_orders m
  where m.id::text like v_hex || '%'
    and right(regexp_replace(m.customer_mobile, '[^0-9]', '', 'g'), 10) = v_mobile
  order by m.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'kind', 'merch',
    'code', 'M-' || upper(left(v_merch.id::text, 8)),
    'status', v_merch.status,
    'payment_status', v_merch.payment_status,
    'reserved_until', v_merch.reserved_until,
    'created_at', v_merch.created_at,
    'status_updated_at', v_merch.status_updated_at,
    'total_amount', v_merch.total_amount,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', i.product_name,
        'variant', i.variant_label,
        'quantity', i.quantity,
        'price', i.unit_price
      ) order by i.product_name, i.variant_label)
      from public.merch_order_items i
      where i.order_id = v_merch.id
    ), '[]'::jsonb)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$function$
;


-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------

create view public.merch_sku_overview with (security_invoker=true) as
 SELECT p.id AS product_id,
    p.slug,
    p.name,
    p.image_paths[1] AS cover_path,
    p.base_price,
    p.is_active,
    p.expected_arrival,
    p.arrival_note,
    COALESCE(v.on_hand, 0::bigint)::integer AS on_hand,
    COALESCE(v.variants, '[]'::jsonb) AS variants,
    COALESCE(s.reserved, 0::bigint)::integer AS reserved,
    COALESCE(s.sold, 0::bigint)::integer AS sold,
    COALESCE(n.interested, 0::bigint)::integer AS interested
   FROM merch_products p
     LEFT JOIN LATERAL ( SELECT sum(mv.stock) FILTER (WHERE mv.is_active) AS on_hand,
            jsonb_agg(jsonb_build_object('id', mv.id, 'label', mv.label, 'stock', mv.stock, 'is_active', mv.is_active, 'interest', ( SELECT count(*) AS count
                   FROM merch_interest mi
                  WHERE mi.variant_id = mv.id)) ORDER BY mv.sort_order, mv.label) AS variants
           FROM merch_variants mv
          WHERE mv.product_id = p.id) v ON true
     LEFT JOIN LATERAL ( SELECT sum(i.quantity) FILTER (WHERE o.payment_status = 'awaiting_payment'::text AND o.status <> 'cancelled'::text) AS reserved,
            sum(i.quantity) FILTER (WHERE (o.payment_status = ANY (ARRAY['paid_unverified'::text, 'paid'::text])) AND o.status <> 'cancelled'::text) AS sold
           FROM merch_order_items i
             JOIN merch_orders o ON o.id = i.order_id
          WHERE i.product_id = p.id) s ON true
     LEFT JOIN LATERAL ( SELECT count(DISTINCT mi.mobile) AS interested
           FROM merch_interest mi
          WHERE mi.product_id = p.id) n ON true
  WHERE is_merch_staff();


-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

CREATE TRIGGER menu_categories_touch BEFORE UPDATE ON public.menu_categories FOR EACH ROW EXECUTE FUNCTION merch_touch_updated_at();
CREATE TRIGGER menu_item_addons_touch BEFORE UPDATE ON public.menu_item_addons FOR EACH ROW EXECUTE FUNCTION merch_touch_updated_at();
CREATE TRIGGER menu_item_variants_limit_trg BEFORE INSERT OR UPDATE OF menu_item_id ON public.menu_item_variants FOR EACH ROW EXECUTE FUNCTION menu_item_variants_limit();
CREATE TRIGGER menu_item_variants_touch BEFORE UPDATE ON public.menu_item_variants FOR EACH ROW EXECUTE FUNCTION merch_touch_updated_at();
CREATE TRIGGER merch_orders_before_update BEFORE UPDATE ON public.merch_orders FOR EACH ROW EXECUTE FUNCTION merch_orders_before_update();
CREATE TRIGGER merch_orders_restore_on_cancel AFTER UPDATE ON public.merch_orders FOR EACH ROW WHEN (((new.status = 'cancelled'::text) AND (old.status <> 'cancelled'::text))) EXECUTE FUNCTION merch_restore_on_cancel();
CREATE TRIGGER merch_products_touch BEFORE UPDATE ON public.merch_products FOR EACH ROW EXECUTE FUNCTION merch_touch_updated_at();
CREATE TRIGGER merch_variants_guard_delete BEFORE DELETE ON public.merch_variants FOR EACH ROW EXECUTE FUNCTION merch_variants_guard_delete();
CREATE TRIGGER merch_variants_touch BEFORE UPDATE ON public.merch_variants FOR EACH ROW EXECUTE FUNCTION merch_touch_updated_at();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER on_order_profile AFTER INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION handle_order_profile();
CREATE TRIGGER touch_order_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION touch_order_updated_at();
CREATE TRIGGER update_delivery_settings_updated_at BEFORE UPDATE ON public.delivery_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_stock_status_updated_at BEFORE UPDATE ON public.stock_status FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.delivery_settings enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_item_addons enable row level security;
alter table public.menu_item_variants enable row level security;
alter table public.menu_items enable row level security;
alter table public.merch_interest enable row level security;
alter table public.merch_order_items enable row level security;
alter table public.merch_orders enable row level security;
alter table public.merch_products enable row level security;
alter table public.merch_variants enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;
alter table public.stock_status enable row level security;
alter table public.track_attempts enable row level security;
alter table public.user_roles enable row level security;

-- ---------------------------------------------------------------------------
-- Policies (app tables and the merch storage bucket)
-- ---------------------------------------------------------------------------

create policy delivery_owner_update on public.delivery_settings as permissive for update to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)))
  with check ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy delivery_public_read on public.delivery_settings as permissive for select to public
  using (true);

create policy categories_admin_write on public.menu_categories as permissive for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy categories_public_read on public.menu_categories as permissive for select to public
  using (true);

create policy addons_admin_write on public.menu_item_addons as permissive for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy addons_public_read on public.menu_item_addons as permissive for select to public
  using ((is_available AND (EXISTS ( SELECT 1
   FROM menu_items m
  WHERE ((m.id = menu_item_addons.menu_item_id) AND m.is_available)))));

create policy addons_staff_read on public.menu_item_addons as permissive for select to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy variants_admin_write on public.menu_item_variants as permissive for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy variants_public_read on public.menu_item_variants as permissive for select to public
  using ((EXISTS ( SELECT 1
   FROM menu_items m
  WHERE ((m.id = menu_item_variants.menu_item_id) AND m.is_available))));

create policy variants_staff_read on public.menu_item_variants as permissive for select to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy menu_admin_delete on public.menu_items as permissive for delete to authenticated
  using (has_role(auth.uid(), 'admin'::app_role));

create policy menu_admin_insert on public.menu_items as permissive for insert to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy menu_admin_update on public.menu_items as permissive for update to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy menu_owner_read_all on public.menu_items as permissive for select to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy menu_public_read_available on public.menu_items as permissive for select to public
  using ((is_available = true));

create policy merch_interest_admin_delete on public.merch_interest as permissive for delete to authenticated
  using (has_role(auth.uid(), 'admin'::app_role));

create policy merch_interest_staff_read on public.merch_interest as permissive for select to authenticated
  using (is_merch_staff());

create policy merch_order_items_customer_read_own on public.merch_order_items as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM merch_orders o
  WHERE ((o.id = merch_order_items.order_id) AND (o.user_id = auth.uid())))));

create policy merch_order_items_staff_read on public.merch_order_items as permissive for select to authenticated
  using (is_merch_staff());

create policy merch_orders_customer_read_own on public.merch_orders as permissive for select to authenticated
  using ((auth.uid() = user_id));

create policy merch_orders_staff_read on public.merch_orders as permissive for select to authenticated
  using (is_merch_staff());

create policy merch_orders_staff_update on public.merch_orders as permissive for update to authenticated
  using (is_merch_staff())
  with check (is_merch_staff());

create policy merch_products_admin_write on public.merch_products as permissive for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy merch_products_public_read on public.merch_products as permissive for select to public
  using ((is_active OR is_merch_staff()));

create policy merch_variants_admin_write on public.merch_variants as permissive for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

create policy merch_variants_public_read on public.merch_variants as permissive for select to public
  using ((is_merch_staff() OR (is_active AND (EXISTS ( SELECT 1
   FROM merch_products p
  WHERE ((p.id = merch_variants.product_id) AND p.is_active))))));

create policy orders_customer_read_own on public.orders as permissive for select to authenticated
  using ((auth.uid() = user_id));

create policy orders_owner_read on public.orders as permissive for select to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy orders_owner_update on public.orders as permissive for update to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)))
  with check ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy "Users can insert own profile" on public.profiles as permissive for insert to public
  with check ((auth.uid() = id));

create policy "Users can update own profile" on public.profiles as permissive for update to public
  using ((auth.uid() = id));

create policy "Users can view own profile" on public.profiles as permissive for select to public
  using ((auth.uid() = id));

create policy stock_owner_delete on public.stock_status as permissive for delete to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy stock_owner_insert on public.stock_status as permissive for insert to authenticated
  with check ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy stock_owner_update on public.stock_status as permissive for update to authenticated
  using ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)))
  with check ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role)));

create policy stock_public_read on public.stock_status as permissive for select to public
  using (true);

create policy "Admins can manage all roles" on public.user_roles as permissive for all to public
  using (has_role(auth.uid(), 'admin'::app_role));

create policy "Users can view their own roles" on public.user_roles as permissive for select to public
  using ((auth.uid() = user_id));

create policy merch_photos_admin_delete on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'merch'::text) AND has_role(auth.uid(), 'admin'::app_role)));

create policy merch_photos_admin_insert on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'merch'::text) AND has_role(auth.uid(), 'admin'::app_role)));

create policy merch_photos_admin_select on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'merch'::text) AND has_role(auth.uid(), 'admin'::app_role)));

create policy merch_photos_admin_update on storage.objects as permissive for update to authenticated
  using (((bucket_id = 'merch'::text) AND has_role(auth.uid(), 'admin'::app_role)))
  with check (((bucket_id = 'merch'::text) AND has_role(auth.uid(), 'admin'::app_role)));


-- ---------------------------------------------------------------------------
-- Table privileges for the API roles
-- ---------------------------------------------------------------------------

revoke all on table public.delivery_settings from anon, authenticated;
revoke all on table public.menu_categories from anon, authenticated;
revoke all on table public.menu_item_addons from anon, authenticated;
revoke all on table public.menu_item_variants from anon, authenticated;
revoke all on table public.menu_items from anon, authenticated;
revoke all on table public.merch_interest from anon, authenticated;
revoke all on table public.merch_order_items from anon, authenticated;
revoke all on table public.merch_orders from anon, authenticated;
revoke all on table public.merch_products from anon, authenticated;
revoke all on table public.merch_sku_overview from anon, authenticated;
revoke all on table public.merch_variants from anon, authenticated;
revoke all on table public.orders from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.stock_status from anon, authenticated;
revoke all on table public.track_attempts from anon, authenticated;
revoke all on table public.user_roles from anon, authenticated;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.delivery_settings to anon;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.delivery_settings to authenticated;
grant SELECT on table public.menu_categories to anon;
grant DELETE, INSERT, SELECT, UPDATE on table public.menu_categories to authenticated;
grant SELECT on table public.menu_item_addons to anon;
grant DELETE, INSERT, SELECT, UPDATE on table public.menu_item_addons to authenticated;
grant SELECT on table public.menu_item_variants to anon;
grant DELETE, INSERT, SELECT, UPDATE on table public.menu_item_variants to authenticated;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.menu_items to anon;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.menu_items to authenticated;
grant DELETE, SELECT on table public.merch_interest to authenticated;
grant SELECT on table public.merch_order_items to authenticated;
grant SELECT on table public.merch_orders to authenticated;
grant SELECT on table public.merch_products to anon;
grant DELETE, INSERT, SELECT, UPDATE on table public.merch_products to authenticated;
grant SELECT on table public.merch_sku_overview to authenticated;
grant SELECT on table public.merch_variants to anon;
grant DELETE, INSERT, SELECT, UPDATE on table public.merch_variants to authenticated;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.orders to anon;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.orders to authenticated;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.profiles to anon;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.profiles to authenticated;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.stock_status to anon;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.stock_status to authenticated;
grant DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on table public.user_roles to anon;
grant MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE on table public.user_roles to authenticated;
grant UPDATE (status, payment_status) on table public.merch_orders to authenticated;
grant UPDATE (full_name, mobile, hostel) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke all on function public.expire_stale_merch_orders() from public, anon, authenticated;
revoke all on function public.get_all_users_with_roles() from public, anon, authenticated;
revoke all on function public.get_pending_users() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_order_profile() from public, anon, authenticated;
revoke all on function public.has_role(_user_id uuid, _role app_role) from public, anon, authenticated;
revoke all on function public.is_merch_staff() from public, anon, authenticated;
revoke all on function public.menu_item_variants_limit() from public, anon, authenticated;
revoke all on function public.merch_orders_before_update() from public, anon, authenticated;
revoke all on function public.merch_restore_on_cancel() from public, anon, authenticated;
revoke all on function public.merch_touch_updated_at() from public, anon, authenticated;
revoke all on function public.merch_variants_guard_delete() from public, anon, authenticated;
revoke all on function public.place_merch_order(p_customer_name text, p_customer_mobile text, p_customer_email text, p_customer_note text, p_items jsonb) from public, anon, authenticated;
revoke all on function public.place_order(p_customer_name text, p_customer_mobile text, p_items jsonb, p_customer_email text, p_customer_note text, p_hostel_name text, p_order_mode text, p_scheduled_for timestamp with time zone, p_payment_method text, p_payment_ref text, p_kitchen_eta integer) from public, anon, authenticated;
revoke all on function public.receive_merch_stock(p_variant_id uuid, p_quantity integer) from public, anon, authenticated;
revoke all on function public.set_merch_arrival(p_product_id uuid, p_expected_arrival date, p_note text) from public, anon, authenticated;
revoke all on function public.set_user_role(p_user_id uuid, p_role app_role) from public, anon, authenticated;
revoke all on function public.show_merch_interest(p_variant_id uuid, p_mobile text, p_name text) from public, anon, authenticated;
revoke all on function public.submit_merch_payment(p_order_id uuid, p_mobile text, p_payment_ref text) from public, anon, authenticated;
revoke all on function public.touch_order_updated_at() from public, anon, authenticated;
revoke all on function public.track_order(p_code text, p_mobile text) from public, anon, authenticated;
revoke all on function public.update_updated_at_column() from public, anon, authenticated;
grant execute on function public.expire_stale_merch_orders() to anon;
grant execute on function public.expire_stale_merch_orders() to authenticated;
grant execute on function public.get_all_users_with_roles() to anon;
grant execute on function public.get_all_users_with_roles() to authenticated;
grant execute on function public.get_pending_users() to anon;
grant execute on function public.get_pending_users() to authenticated;
grant execute on function public.handle_new_user() to anon;
grant execute on function public.handle_new_user() to authenticated;
grant execute on function public.handle_new_user() to public;
grant execute on function public.handle_order_profile() to anon;
grant execute on function public.handle_order_profile() to authenticated;
grant execute on function public.has_role(_user_id uuid, _role app_role) to anon;
grant execute on function public.has_role(_user_id uuid, _role app_role) to authenticated;
grant execute on function public.has_role(_user_id uuid, _role app_role) to public;
grant execute on function public.is_merch_staff() to anon;
grant execute on function public.is_merch_staff() to authenticated;
grant execute on function public.menu_item_variants_limit() to anon;
grant execute on function public.menu_item_variants_limit() to authenticated;
grant execute on function public.menu_item_variants_limit() to public;
grant execute on function public.merch_orders_before_update() to anon;
grant execute on function public.merch_orders_before_update() to authenticated;
grant execute on function public.merch_orders_before_update() to public;
grant execute on function public.merch_restore_on_cancel() to anon;
grant execute on function public.merch_restore_on_cancel() to authenticated;
grant execute on function public.merch_restore_on_cancel() to public;
grant execute on function public.merch_touch_updated_at() to anon;
grant execute on function public.merch_touch_updated_at() to authenticated;
grant execute on function public.merch_touch_updated_at() to public;
grant execute on function public.merch_variants_guard_delete() to anon;
grant execute on function public.merch_variants_guard_delete() to authenticated;
grant execute on function public.merch_variants_guard_delete() to public;
grant execute on function public.place_merch_order(p_customer_name text, p_customer_mobile text, p_customer_email text, p_customer_note text, p_items jsonb) to anon;
grant execute on function public.place_merch_order(p_customer_name text, p_customer_mobile text, p_customer_email text, p_customer_note text, p_items jsonb) to authenticated;
grant execute on function public.place_order(p_customer_name text, p_customer_mobile text, p_items jsonb, p_customer_email text, p_customer_note text, p_hostel_name text, p_order_mode text, p_scheduled_for timestamp with time zone, p_payment_method text, p_payment_ref text, p_kitchen_eta integer) to anon;
grant execute on function public.place_order(p_customer_name text, p_customer_mobile text, p_items jsonb, p_customer_email text, p_customer_note text, p_hostel_name text, p_order_mode text, p_scheduled_for timestamp with time zone, p_payment_method text, p_payment_ref text, p_kitchen_eta integer) to authenticated;
grant execute on function public.receive_merch_stock(p_variant_id uuid, p_quantity integer) to anon;
grant execute on function public.receive_merch_stock(p_variant_id uuid, p_quantity integer) to authenticated;
grant execute on function public.set_merch_arrival(p_product_id uuid, p_expected_arrival date, p_note text) to anon;
grant execute on function public.set_merch_arrival(p_product_id uuid, p_expected_arrival date, p_note text) to authenticated;
grant execute on function public.set_user_role(p_user_id uuid, p_role app_role) to anon;
grant execute on function public.set_user_role(p_user_id uuid, p_role app_role) to authenticated;
grant execute on function public.show_merch_interest(p_variant_id uuid, p_mobile text, p_name text) to anon;
grant execute on function public.show_merch_interest(p_variant_id uuid, p_mobile text, p_name text) to authenticated;
grant execute on function public.submit_merch_payment(p_order_id uuid, p_mobile text, p_payment_ref text) to anon;
grant execute on function public.submit_merch_payment(p_order_id uuid, p_mobile text, p_payment_ref text) to authenticated;
grant execute on function public.touch_order_updated_at() to anon;
grant execute on function public.touch_order_updated_at() to authenticated;
grant execute on function public.touch_order_updated_at() to public;
grant execute on function public.track_order(p_code text, p_mobile text) to anon;
grant execute on function public.track_order(p_code text, p_mobile text) to authenticated;
grant execute on function public.update_updated_at_column() to anon;
grant execute on function public.update_updated_at_column() to authenticated;
grant execute on function public.update_updated_at_column() to public;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.delivery_settings;
alter publication supabase_realtime add table public.merch_orders;
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.stock_status;

-- ---------------------------------------------------------------------------
-- Storage bucket for merch photos
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('merch', 'merch', true, 5242880, '{image/jpeg,image/png,image/webp}') on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Scheduled jobs
-- ---------------------------------------------------------------------------

select cron.schedule('expire-merch-holds', '* * * * *', 'select public.expire_stale_merch_orders()');
