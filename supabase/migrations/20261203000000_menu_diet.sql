-- Veg, egg or non-veg marks, on items and on each of their options.
--
-- The printed menu has three price columns (green, orange, red). An item such as Chow
-- Mein is one product whose options are Veg, Egg and Chicken, each with its own mark.

alter table public.menu_items add column diet text check (diet in ('veg', 'egg', 'nonveg'));
-- Null means "same as the item".
alter table public.menu_item_variants add column diet text check (diet in ('veg', 'egg', 'nonveg'));

update public.menu_items set diet = case when is_veg then 'veg' else 'nonveg' end;
alter table public.menu_items alter column diet set not null;

-- is_veg is kept for existing code and always follows diet. A write that only sets
-- is_veg (an older app version) still works.
create or replace function public.menu_items_sync_diet()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.diet is null or (tg_op = 'UPDATE' and new.diet = old.diet and new.is_veg is distinct from old.is_veg) then
    new.diet := case when new.is_veg then 'veg' else 'nonveg' end;
  end if;
  new.is_veg := new.diet = 'veg';
  return new;
end;
$$;

create trigger menu_items_sync_diet before insert or update on public.menu_items
  for each row execute function public.menu_items_sync_diet();

-- Same as the baseline, except that the kitchen line takes its veg mark from the chosen option.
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
      'isVeg', case when v_has_variants and v_variant.diet is not null then v_variant.diet = 'veg' else v_menu.is_veg end,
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
