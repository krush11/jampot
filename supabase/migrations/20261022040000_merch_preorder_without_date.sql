-- Pre-orders no longer need an expected arrival date, and variants can be deleted.
--
-- 1. Made-to-order products (T-shirts and the like) have to be pre-ordered with
--    no date to promise. A sold-out variant now accepts pre-orders whenever the
--    product's "allow_preorder" switch is on; the arrival date is optional.
--    Pre-ordered lines keep `promised_arrival` null when there is no date.
--
-- 2. Deleting a variant is allowed, but never while an open order still depends
--    on it: that would orphan an unpaid hold or a waiting pre-order and its
--    stock could never be returned or allocated. Finished (collected or
--    cancelled) orders keep their snapshot and simply lose the link.

begin;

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
    elsif v_variant.stock = 0 and v_product.allow_preorder then
      -- Uncapped and date-free: made-to-order items (e.g. tees) take pre-orders
      -- with no arrival date. A pre-order takes no stock now; it is allocated
      -- when stock arrives.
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

create or replace function public.merch_variants_guard_delete()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

drop trigger if exists merch_variants_guard_delete on public.merch_variants;
create trigger merch_variants_guard_delete
  before delete on public.merch_variants
  for each row execute function public.merch_variants_guard_delete();

commit;
