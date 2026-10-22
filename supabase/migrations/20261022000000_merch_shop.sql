-- Café Jampot merch shop.
-- Products with variants (own stock + pre-order slots), pickup-only UPI orders,
-- server-authoritative pricing and stock, and a public photo bucket that only
-- admins can write to. Orders are created only through security-definer RPCs.

begin;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_merch_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff');
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.merch_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text check (description is null or char_length(description) <= 2000),
  base_price numeric(10,2) not null check (base_price >= 0),
  -- Storage paths inside the public "merch" bucket; the first one is the cover.
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 10),
  is_active boolean not null default true,
  -- One date per product (SKU), regardless of variants.
  expected_arrival date,
  arrival_note text check (arrival_note is null or char_length(arrival_note) <= 300),
  allow_preorder boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.merch_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.merch_products(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 60),
  price_override numeric(10,2) check (price_override is null or price_override >= 0),
  stock integer not null default 0 check (stock >= 0),
  preorder_slots integer not null default 0 check (preorder_slots >= 0),
  -- Soft delete: old orders keep pointing at the variant.
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, label)
);

create table public.merch_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 80),
  customer_mobile text not null check (customer_mobile ~ '^[0-9]{10,13}$'),
  customer_email text check (customer_email is null or char_length(customer_email) <= 254),
  customer_note text check (customer_note is null or char_length(customer_note) <= 500),
  total_amount numeric(10,2) not null default 0 check (total_amount >= 0),
  status text not null default 'placed'
    check (status in ('placed', 'awaiting_arrival', 'ready', 'collected', 'cancelled')),
  payment_status text not null default 'awaiting_payment'
    check (payment_status in ('awaiting_payment', 'paid_unverified', 'paid', 'failed', 'refunded', 'expired')),
  payment_method text not null default 'upi' check (payment_method = 'upi'),
  payment_ref text check (payment_ref is null or char_length(payment_ref) <= 50),
  reserved_until timestamptz not null,
  payment_verified_at timestamptz,
  payment_verified_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status_updated_at timestamptz not null default now()
);

create table public.merch_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.merch_orders(id) on delete cascade,
  product_id uuid references public.merch_products(id) on delete set null,
  variant_id uuid references public.merch_variants(id) on delete set null,
  -- Snapshot, so later edits to the product never rewrite history.
  product_name text not null,
  variant_label text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 10),
  is_preorder boolean not null default false,
  allocated boolean not null default true,
  promised_arrival date,
  check (is_preorder or allocated)
);

create index merch_products_active_sort_idx on public.merch_products (is_active, sort_order);
create index merch_variants_product_idx on public.merch_variants (product_id, sort_order);
create index merch_orders_created_idx on public.merch_orders (created_at desc);
create index merch_orders_payment_idx on public.merch_orders (payment_status, created_at desc);
create index merch_orders_mobile_idx on public.merch_orders (customer_mobile, created_at desc);
create index merch_orders_user_idx on public.merch_orders (user_id) where user_id is not null;
create index merch_orders_holds_idx on public.merch_orders (reserved_until) where payment_status = 'awaiting_payment';
create index merch_order_items_order_idx on public.merch_order_items (order_id);
create index merch_order_items_variant_idx on public.merch_order_items (variant_id) where variant_id is not null;
create index merch_order_items_product_idx on public.merch_order_items (product_id) where product_id is not null;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.merch_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger merch_products_touch before update on public.merch_products
  for each row execute function public.merch_touch_updated_at();
create trigger merch_variants_touch before update on public.merch_variants
  for each row execute function public.merch_touch_updated_at();

create or replace function public.merch_orders_before_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();

  if old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled order cannot be reopened';
  end if;

  -- Failed, refunded and expired payments release the order (and its stock).
  if new.payment_status in ('failed', 'refunded', 'expired') then
    new.status := 'cancelled';
  end if;

  if new.status in ('ready', 'collected') and exists (
    select 1 from public.merch_order_items i
    where i.order_id = new.id and not i.allocated
  ) then
    raise exception 'Pre-order stock has not arrived yet';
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
$$;

create trigger merch_orders_before_update before update on public.merch_orders
  for each row execute function public.merch_orders_before_update();

-- Hand pre-order stock to the oldest waiting orders first. Internal only.
create or replace function public.merch_allocate_preorders(p_variant_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_stock integer;
  v_line record;
begin
  select v.stock into v_stock from public.merch_variants v where v.id = p_variant_id for update;
  if not found then
    return;
  end if;

  for v_line in
    select i.id, i.quantity
    from public.merch_order_items i
    join public.merch_orders o on o.id = i.order_id
    where i.variant_id = p_variant_id
      and i.is_preorder
      and not i.allocated
      and o.status <> 'cancelled'
    order by o.created_at, i.id
    for update of i
  loop
    exit when v_stock < v_line.quantity;
    v_stock := v_stock - v_line.quantity;
    update public.merch_order_items set allocated = true where id = v_line.id;
  end loop;

  update public.merch_variants set stock = v_stock where id = p_variant_id;

  -- Orders whose every line is now covered (and paid) are ready for pickup.
  update public.merch_orders o
  set status = 'ready'
  where o.status = 'awaiting_arrival'
    and o.payment_status in ('paid_unverified', 'paid')
    and exists (select 1 from public.merch_order_items i where i.order_id = o.id and i.variant_id = p_variant_id)
    and not exists (select 1 from public.merch_order_items i where i.order_id = o.id and not i.allocated);
end;
$$;

-- When an order is cancelled, return its stock (or pre-order slots).
create or replace function public.merch_restore_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_line record;
begin
  for v_line in
    select i.variant_id, i.quantity, i.is_preorder, i.allocated
    from public.merch_order_items i
    where i.order_id = new.id and i.variant_id is not null
    order by i.variant_id
  loop
    if v_line.is_preorder and not v_line.allocated then
      update public.merch_variants set preorder_slots = preorder_slots + v_line.quantity where id = v_line.variant_id;
    else
      update public.merch_variants set stock = stock + v_line.quantity where id = v_line.variant_id;
    end if;
  end loop;

  -- Returned units may now cover other customers' waiting pre-orders.
  for v_line in
    select distinct i.variant_id
    from public.merch_order_items i
    where i.order_id = new.id and i.variant_id is not null
    order by i.variant_id
  loop
    perform public.merch_allocate_preorders(v_line.variant_id);
  end loop;

  return null;
end;
$$;

-- No "of status" column list: a column-specific trigger only fires when the
-- column is in the UPDATE's SET list, and failed/refunded/expired payments set
-- status from the BEFORE trigger instead.
create trigger merch_orders_restore_on_cancel
  after update on public.merch_orders
  for each row
  when (new.status = 'cancelled' and old.status <> 'cancelled')
  execute function public.merch_restore_on_cancel();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.merch_products enable row level security;
alter table public.merch_variants enable row level security;
alter table public.merch_orders enable row level security;
alter table public.merch_order_items enable row level security;

create policy merch_products_public_read
  on public.merch_products for select
  using (is_active or public.is_merch_staff());

create policy merch_products_admin_write
  on public.merch_products for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy merch_variants_public_read
  on public.merch_variants for select
  using (
    public.is_merch_staff()
    or (is_active and exists (
      select 1 from public.merch_products p where p.id = merch_variants.product_id and p.is_active
    ))
  );

create policy merch_variants_admin_write
  on public.merch_variants for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy merch_orders_staff_read
  on public.merch_orders for select to authenticated
  using (public.is_merch_staff());

create policy merch_orders_customer_read_own
  on public.merch_orders for select to authenticated
  using (auth.uid() = user_id);

create policy merch_orders_staff_update
  on public.merch_orders for update to authenticated
  using (public.is_merch_staff())
  with check (public.is_merch_staff());

create policy merch_order_items_staff_read
  on public.merch_order_items for select to authenticated
  using (public.is_merch_staff());

create policy merch_order_items_customer_read_own
  on public.merch_order_items for select to authenticated
  using (exists (
    select 1 from public.merch_orders o
    where o.id = merch_order_items.order_id and o.user_id = auth.uid()
  ));

revoke all on public.merch_products, public.merch_variants, public.merch_orders, public.merch_order_items
  from anon, authenticated;

grant select on public.merch_products, public.merch_variants to anon, authenticated;
grant insert, update, delete on public.merch_products, public.merch_variants to authenticated;
grant select on public.merch_orders, public.merch_order_items to authenticated;
-- Staff may only move an order through its statuses; every other column is
-- written by the RPCs below.
grant update (status, payment_status) on public.merch_orders to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Cancel unpaid holds that ran out of time; the cancel trigger returns stock.
create or replace function public.expire_stale_merch_orders()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create or replace function public.place_merch_order(
  p_customer_name text,
  p_customer_mobile text,
  p_customer_email text,
  p_customer_note text,
  p_items jsonb
)
returns table (order_id uuid, total_amount numeric, reserved_until timestamptz, has_preorder boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
  v_preorder boolean;
  v_any_preorder boolean := false;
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
      v_preorder := false;
    elsif v_variant.stock = 0
      and v_product.allow_preorder
      and v_product.expected_arrival is not null
      and v_variant.preorder_slots >= v_line.quantity
    then
      update public.merch_variants set preorder_slots = preorder_slots - v_line.quantity where id = v_variant.id;
      v_preorder := true;
      v_any_preorder := true;
    elsif v_variant.stock > 0 then
      raise exception 'Only % left of % (%)', v_variant.stock, v_product.name, v_variant.label;
    else
      raise exception 'Sold out: % (%)', v_product.name, v_variant.label;
    end if;

    insert into public.merch_order_items (
      order_id, product_id, variant_id, product_name, variant_label,
      unit_price, quantity, is_preorder, allocated, promised_arrival
    ) values (
      v_order_id, v_product.id, v_variant.id, v_product.name, v_variant.label,
      v_unit, v_line.quantity, v_preorder, not v_preorder,
      case when v_preorder then v_product.expected_arrival end
    );

    v_total := v_total + v_unit * v_line.quantity;
  end loop;

  update public.merch_orders o
  set total_amount = v_total,
      status = case when v_any_preorder then 'awaiting_arrival' else 'placed' end
  where o.id = v_order_id;

  return query select v_order_id, v_total, v_reserved, v_any_preorder;
end;
$$;

-- The customer's "I've paid" step. The order id plus the matching mobile
-- number authorises guests.
create or replace function public.submit_merch_payment(
  p_order_id uuid,
  p_mobile text,
  p_payment_ref text default null
)
returns table (payment_status text, status text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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

  -- A normal order is now ready to be processed; a pre-order whose stock has
  -- already been set aside is ready for pickup.
  update public.merch_orders o
  set status = 'ready'
  where o.id = v_order.id
    and o.status = 'awaiting_arrival'
    and not exists (select 1 from public.merch_order_items i where i.order_id = o.id and not i.allocated);

  return query select o.payment_status, o.status from public.merch_orders o where o.id = v_order.id;
end;
$$;

-- "Stock arrived": add units, then give them to waiting pre-orders oldest first.
create or replace function public.receive_merch_stock(p_variant_id uuid, p_quantity integer)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_stock integer;
begin
  if not public.is_merch_staff() then
    raise exception 'Staff access required';
  end if;

  if p_quantity is null or p_quantity not between 1 and 100000 then
    raise exception 'Quantity must be between 1 and 100000';
  end if;

  update public.merch_variants set stock = stock + p_quantity where id = p_variant_id;
  if not found then
    raise exception 'Variant not found';
  end if;

  perform public.merch_allocate_preorders(p_variant_id);

  select v.stock into v_stock from public.merch_variants v where v.id = p_variant_id;
  return v_stock;
end;
$$;

-- Staff and admins can set the expected arrival of a whole product at once.
create or replace function public.set_merch_arrival(
  p_product_id uuid,
  p_expected_arrival date,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

revoke all on function public.is_merch_staff() from public;
revoke all on function public.merch_allocate_preorders(uuid) from public;
revoke all on function public.expire_stale_merch_orders() from public;
revoke all on function public.place_merch_order(text, text, text, text, jsonb) from public;
revoke all on function public.submit_merch_payment(uuid, text, text) from public;
revoke all on function public.receive_merch_stock(uuid, integer) from public;
revoke all on function public.set_merch_arrival(uuid, date, text) from public;

grant execute on function public.is_merch_staff() to anon, authenticated;
grant execute on function public.expire_stale_merch_orders() to authenticated;
grant execute on function public.place_merch_order(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.submit_merch_payment(uuid, text, text) to anon, authenticated;
grant execute on function public.receive_merch_stock(uuid, integer) to authenticated;
grant execute on function public.set_merch_arrival(uuid, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Consolidated per-SKU view for the admin page (staff and admins only)
-- ---------------------------------------------------------------------------

create or replace view public.merch_sku_overview
with (security_invoker = true) as
select
  p.id as product_id,
  p.slug,
  p.name,
  p.image_paths[1] as cover_path,
  p.base_price,
  p.is_active,
  p.expected_arrival,
  p.arrival_note,
  p.allow_preorder,
  coalesce(v.on_hand, 0)::integer as on_hand,
  coalesce(v.preorder_slots_left, 0)::integer as preorder_slots_left,
  coalesce(v.variants, '[]'::jsonb) as variants,
  coalesce(s.reserved, 0)::integer as reserved,
  coalesce(s.sold, 0)::integer as sold,
  coalesce(s.preorders_owed, 0)::integer as preorders_owed
from public.merch_products p
left join lateral (
  select
    sum(mv.stock) filter (where mv.is_active) as on_hand,
    sum(mv.preorder_slots) filter (where mv.is_active) as preorder_slots_left,
    jsonb_agg(
      jsonb_build_object(
        'id', mv.id,
        'label', mv.label,
        'stock', mv.stock,
        'preorder_slots', mv.preorder_slots,
        'is_active', mv.is_active
      ) order by mv.sort_order, mv.label
    ) as variants
  from public.merch_variants mv
  where mv.product_id = p.id
) v on true
left join lateral (
  select
    sum(i.quantity) filter (where o.payment_status = 'awaiting_payment' and o.status <> 'cancelled') as reserved,
    sum(i.quantity) filter (where o.payment_status in ('paid_unverified', 'paid') and o.status <> 'cancelled') as sold,
    sum(i.quantity) filter (where i.is_preorder and not i.allocated and o.status <> 'cancelled') as preorders_owed
  from public.merch_order_items i
  join public.merch_orders o on o.id = i.order_id
  where i.product_id = p.id
) s on true
where public.is_merch_staff();

revoke all on public.merch_sku_overview from anon, authenticated;
grant select on public.merch_sku_overview to authenticated;

-- ---------------------------------------------------------------------------
-- Photo storage: public read, admin-only write
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merch', 'merch', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy merch_photos_admin_insert
  on storage.objects for insert to authenticated
  with check (bucket_id = 'merch' and public.has_role(auth.uid(), 'admin'));

create policy merch_photos_admin_update
  on storage.objects for update to authenticated
  using (bucket_id = 'merch' and public.has_role(auth.uid(), 'admin'))
  with check (bucket_id = 'merch' and public.has_role(auth.uid(), 'admin'));

create policy merch_photos_admin_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'merch' and public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------------------
-- Realtime: the admin page watches orders live
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'merch_orders'
  ) then
    alter publication supabase_realtime add table public.merch_orders;
  end if;
end
$$;

commit;
