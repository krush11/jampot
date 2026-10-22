-- Replace pre-orders with "show interest".
--
-- Pre-orders are removed completely: sold-out items can no longer be bought
-- ahead of stock. Instead a customer can register interest in a sold-out size
-- (mobile number required so one person cannot inflate the count and staff can
-- reach them), and the admin sees interest counts per product and per size.
--
-- This drops allow_preorder, the pre-order columns on order items, the
-- allocation function and the awaiting_arrival status. It refuses to run if
-- an unfulfilled pre-order still exists, so no customer's paid order is lost.
-- The expected arrival date stays as information shown on sold-out items.

begin;

do $$
begin
  if exists (
    select 1
    from public.merch_order_items i
    join public.merch_orders o on o.id = i.order_id
    where i.is_preorder and not i.allocated and o.status <> 'cancelled'
  ) then
    raise exception 'Unfulfilled pre-orders exist. Fulfil or cancel them before removing pre-orders.';
  end if;
end
$$;

-- Whatever is left in awaiting_arrival has all its stock set aside already.
update public.merch_orders set status = 'placed' where status = 'awaiting_arrival';

drop view if exists public.merch_sku_overview;

-- ---------------------------------------------------------------------------
-- Functions and triggers without any pre-order logic
-- ---------------------------------------------------------------------------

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
    select i.variant_id, i.quantity
    from public.merch_order_items i
    where i.order_id = new.id and i.variant_id is not null
    order by i.variant_id
  loop
    update public.merch_variants set stock = stock + v_line.quantity where id = v_line.variant_id;
  end loop;
  return null;
end;
$$;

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

  update public.merch_variants set stock = stock + p_quantity where id = p_variant_id returning stock into v_stock;
  if not found then
    raise exception 'Variant not found';
  end if;

  return v_stock;
end;
$$;

drop function if exists public.merch_allocate_preorders(uuid);
drop function if exists public.place_merch_order(text, text, text, text, jsonb);

create or replace function public.place_merch_order(
  p_customer_name text,
  p_customer_mobile text,
  p_customer_email text,
  p_customer_note text,
  p_items jsonb
)
returns table (order_id uuid, total_amount numeric, reserved_until timestamptz)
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
$$;

revoke all on function public.place_merch_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_merch_order(text, text, text, text, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Drop the pre-order columns and status
-- ---------------------------------------------------------------------------

alter table public.merch_order_items
  drop column is_preorder,
  drop column allocated,
  drop column promised_arrival;

alter table public.merch_products drop column allow_preorder;

alter table public.merch_orders drop constraint merch_orders_status_check;
alter table public.merch_orders add constraint merch_orders_status_check
  check (status in ('placed', 'ready', 'collected', 'cancelled'));

-- ---------------------------------------------------------------------------
-- Interest: one row per (size, mobile number)
-- ---------------------------------------------------------------------------

create table public.merch_interest (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.merch_products(id) on delete cascade,
  variant_id uuid not null references public.merch_variants(id) on delete cascade,
  name text check (name is null or char_length(name) <= 80),
  mobile text not null check (mobile ~ '^[0-9]{10,13}$'),
  created_at timestamptz not null default now(),
  unique (variant_id, mobile)
);

create index merch_interest_product_idx on public.merch_interest (product_id, created_at desc);
create index merch_interest_mobile_idx on public.merch_interest (mobile, created_at desc);

alter table public.merch_interest enable row level security;

create policy merch_interest_staff_read
  on public.merch_interest for select to authenticated
  using (public.is_merch_staff());

create policy merch_interest_admin_delete
  on public.merch_interest for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

revoke all on public.merch_interest from anon, authenticated;
grant select, delete on public.merch_interest to authenticated;

-- Returns true when the interest was newly recorded, false when this number had
-- already shown interest in the size. Only sold-out sizes can collect interest.
create or replace function public.show_merch_interest(
  p_variant_id uuid,
  p_mobile text,
  p_name text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_mobile text := regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g');
  v_variant public.merch_variants%rowtype;
  v_inserted integer;
begin
  if char_length(v_mobile) not between 10 and 13 then
    raise exception 'Please enter a valid mobile number';
  end if;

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
$$;

revoke all on function public.show_merch_interest(uuid, text, text) from public;
grant execute on function public.show_merch_interest(uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- SKU overview, now with interest instead of pre-orders owed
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
  coalesce(v.on_hand, 0)::integer as on_hand,
  coalesce(v.variants, '[]'::jsonb) as variants,
  coalesce(s.reserved, 0)::integer as reserved,
  coalesce(s.sold, 0)::integer as sold,
  coalesce(n.interested, 0)::integer as interested
from public.merch_products p
left join lateral (
  select
    sum(mv.stock) filter (where mv.is_active) as on_hand,
    jsonb_agg(
      jsonb_build_object(
        'id', mv.id,
        'label', mv.label,
        'stock', mv.stock,
        'is_active', mv.is_active,
        'interest', (select count(*) from public.merch_interest mi where mi.variant_id = mv.id)
      ) order by mv.sort_order, mv.label
    ) as variants
  from public.merch_variants mv
  where mv.product_id = p.id
) v on true
left join lateral (
  select
    sum(i.quantity) filter (where o.payment_status = 'awaiting_payment' and o.status <> 'cancelled') as reserved,
    sum(i.quantity) filter (where o.payment_status in ('paid_unverified', 'paid') and o.status <> 'cancelled') as sold
  from public.merch_order_items i
  join public.merch_orders o on o.id = i.order_id
  where i.product_id = p.id
) s on true
left join lateral (
  -- People, not clicks: someone interested in two sizes counts once here.
  select count(distinct mi.mobile) as interested
  from public.merch_interest mi
  where mi.product_id = p.id
) n on true
where public.is_merch_staff();

revoke all on public.merch_sku_overview from anon, authenticated;
grant select on public.merch_sku_overview to authenticated;

commit;
