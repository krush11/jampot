-- Customisations ("add-ons") on menu items.
--
-- Extras such as "Add On Egg" or "Extra Cheese" used to be separate dishes in the
-- menu. They are now optional add-ons attached to the items they belong to, chosen
-- while customising the item. Add-ons are priced on the server inside place_order:
-- the browser sends add-on ids only, every id must be an available add-on of that
-- same item, and the line price becomes base price plus add-ons.
--
-- The four existing extras are converted (Egg on Maggi, extra toasted bread on
-- egg dishes, extra cheese on grill and pasta) and removed as dishes. Admins can
-- add, change or remove add-ons per item in the owner console.

begin;

create table public.menu_item_addons (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  price numeric(10,2) not null check (price >= 0),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index menu_item_addons_name_uidx on public.menu_item_addons (menu_item_id, lower(trim(name)));
create index menu_item_addons_item_idx on public.menu_item_addons (menu_item_id, sort_order);

-- Generic "set updated_at" trigger function (created for merch, reused here).
create trigger menu_item_addons_touch before update on public.menu_item_addons
  for each row execute function public.merch_touch_updated_at();

alter table public.menu_item_addons enable row level security;

-- Customers see only available add-ons of available items; staff and admins see all.
create policy addons_public_read
  on public.menu_item_addons for select
  using (
    is_available and exists (
      select 1 from public.menu_items m where m.id = menu_item_addons.menu_item_id and m.is_available
    )
  );

create policy addons_staff_read
  on public.menu_item_addons for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy addons_admin_write
  on public.menu_item_addons for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.menu_item_addons from anon, authenticated;
grant select on public.menu_item_addons to anon, authenticated;
grant insert, update, delete on public.menu_item_addons to authenticated;

-- Staff can switch an add-on on or off during service (like stock), without being
-- able to change its name or price.
create or replace function public.set_addon_availability(p_addon_id uuid, p_available boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff')) then
    raise exception 'Staff access required';
  end if;

  update public.menu_item_addons set is_available = coalesce(p_available, true) where id = p_addon_id;
  if not found then
    raise exception 'Add-on not found';
  end if;
end;
$$;

revoke all on function public.set_addon_availability(uuid, boolean) from public;
grant execute on function public.set_addon_availability(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Convert the existing extras into add-ons, then remove them as dishes
-- ---------------------------------------------------------------------------

insert into public.menu_item_addons (menu_item_id, name, price, is_veg, sort_order)
select m.id, 'Egg', 20, false, 1
from public.menu_items m
where m.category = 'maggi-starters'
  and m.name in ('Plain Maggi', 'Vegetable Maggi', 'Cheese Maggi', 'Chilli Oil Maggi')
on conflict do nothing;

insert into public.menu_item_addons (menu_item_id, name, price, is_veg, sort_order)
select m.id, 'Extra 2 toasted bread', 20, true, 1
from public.menu_items m
where m.category = 'eggs'
  and m.name in ('Omelette', 'Egg Bhurji', 'Egg Bhurji + Toast')
on conflict do nothing;

insert into public.menu_item_addons (menu_item_id, name, price, is_veg, sort_order)
select m.id, 'Extra cheese', 20, true, 1
from public.menu_items m
where m.category in ('grill', 'pasta')
  and m.name <> 'Extra Cheese'
on conflict do nothing;

delete from public.stock_status
where item_id in (
  select m.id::text from public.menu_items m
  where (m.name, m.category) in (
    ('Add On Egg', 'maggi-starters'),
    ('Extra 2 Toasted Bread', 'eggs'),
    ('Extra Cheese', 'grill'),
    ('Extra Cheese', 'pasta')
  )
);

delete from public.menu_items m
where (m.name, m.category) in (
  ('Add On Egg', 'maggi-starters'),
  ('Extra 2 Toasted Bread', 'eggs'),
  ('Extra Cheese', 'grill'),
  ('Extra Cheese', 'pasta')
);

-- ---------------------------------------------------------------------------
-- place_order with add-ons (otherwise identical to the hardened version)
-- ---------------------------------------------------------------------------

create or replace function public.place_order(
  p_customer_name text,
  p_customer_mobile text,
  p_items jsonb,
  p_customer_email text default null,
  p_customer_note text default null,
  p_hostel_name text default null,
  p_order_mode text default 'pickup',
  p_scheduled_for timestamptz default null,
  p_payment_method text default 'counter',
  p_payment_ref text default null,
  p_kitchen_eta integer default null
)
returns table (
  order_id uuid,
  subtotal numeric,
  gst numeric,
  delivery_fee numeric,
  total_amount numeric
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_line jsonb;
  v_raw_id text;
  v_base_id uuid;
  v_variant text;
  v_quantity integer;
  v_price numeric;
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
    v_raw_id := coalesce(v_line ->> 'id', '');
    v_variant := case
      when v_raw_id ~ '-small$' then 'small'
      when v_raw_id ~ '-large$' then 'large'
      else null
    end;

    begin
      v_base_id := regexp_replace(v_raw_id, '-(small|large)$', '')::uuid;
      v_quantity := (v_line ->> 'quantity')::integer;
    exception when others then
      raise exception 'Invalid menu item';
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

    if v_variant = 'small' then
      v_price := v_menu.price_small;
    elsif v_variant = 'large' then
      v_price := v_menu.price_large;
    else
      if v_menu.price_small is not null or v_menu.price_large is not null then
        raise exception 'Please select a size for %', v_menu.name;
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
      'id', v_raw_id,
      'menuItemId', v_menu.id,
      'name', v_menu.name || case when v_variant is null then '' else ' (' || initcap(v_variant) || ')' end,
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
$$;

commit;
