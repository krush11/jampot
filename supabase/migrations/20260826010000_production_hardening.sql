-- Café Jampot production hardening.
-- Server-authoritative order pricing, least-privilege RLS, guarded team roles,
-- payment audit fields, validation constraints, and realtime order delivery.

begin;

alter table public.orders
  add column if not exists customer_note text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists status_updated_at timestamptz not null default now(),
  add column if not exists payment_verified_at timestamptz,
  add column if not exists payment_verified_by uuid references auth.users(id);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_created_at_idx on public.orders (status, created_at desc);
create index if not exists orders_payment_status_idx on public.orders (payment_status, created_at desc);
create index if not exists orders_customer_mobile_idx on public.orders (customer_mobile, created_at desc);
create index if not exists orders_scheduled_for_idx on public.orders (scheduled_for) where scheduled_for is not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_status_check') then
    alter table public.orders add constraint orders_status_check
      check (status in ('pending', 'preparing', 'ready', 'completed', 'cancelled')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_payment_status_check') then
    alter table public.orders add constraint orders_payment_status_check
      check (payment_status in ('unpaid', 'paid_unverified', 'paid', 'failed', 'refunded')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_payment_method_check') then
    alter table public.orders add constraint orders_payment_method_check
      check (payment_method is null or payment_method in ('upi', 'counter')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_mode_check') then
    alter table public.orders add constraint orders_mode_check
      check (order_mode in ('pickup', 'dine_in', 'delivery')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_amounts_check') then
    alter table public.orders add constraint orders_amounts_check
      check (subtotal >= 0 and gst >= 0 and delivery_fee >= 0 and total_amount >= 0) not valid;
  end if;
end
$$;

create or replace function public.touch_order_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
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
$$;

drop trigger if exists touch_order_updated_at on public.orders;
create trigger touch_order_updated_at
  before update on public.orders
  for each row execute function public.touch_order_updated_at();

alter table public.menu_items enable row level security;
alter table public.stock_status enable row level security;
alter table public.delivery_settings enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;

-- Replace historical policies on the critical public API tables with a
-- deterministic least-privilege policy set.
do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('menu_items', 'stock_status', 'delivery_settings', 'orders')
  loop
    execute format('drop policy if exists %I on %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end
$$;

create policy menu_public_read_available
  on public.menu_items for select
  using (is_available = true);

create policy menu_owner_read_all
  on public.menu_items for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy menu_admin_insert
  on public.menu_items for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

create policy menu_admin_update
  on public.menu_items for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy menu_admin_delete
  on public.menu_items for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy stock_public_read
  on public.stock_status for select
  using (true);

create policy stock_owner_insert
  on public.stock_status for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy stock_owner_update
  on public.stock_status for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'))
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy stock_owner_delete
  on public.stock_status for delete to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy delivery_public_read
  on public.delivery_settings for select
  using (true);

create policy delivery_owner_update
  on public.delivery_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'))
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy orders_owner_read
  on public.orders for select to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

create policy orders_customer_read_own
  on public.orders for select to authenticated
  using (auth.uid() = user_id);

create policy orders_owner_update
  on public.orders for update to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'))
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'staff'));

revoke insert, update, delete on public.menu_items from anon;
revoke insert, update, delete on public.stock_status from anon;
revoke insert, update, delete on public.delivery_settings from anon;
revoke insert, update, delete on public.orders from anon, authenticated;

grant select on public.menu_items, public.stock_status, public.delivery_settings to anon, authenticated;
grant insert, update, delete on public.menu_items to authenticated;
grant insert, update, delete on public.stock_status to authenticated;
grant update on public.delivery_settings, public.orders to authenticated;
grant select on public.orders to authenticated;

-- Customers may update only contact/preferences; loyalty balances remain
-- server-owned through the order trigger.
revoke update on public.profiles from authenticated;
grant update (full_name, mobile, hostel) on public.profiles to authenticated;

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

    v_subtotal := v_subtotal + (v_price * v_quantity);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_raw_id,
      'menuItemId', v_menu.id,
      'name', v_menu.name || case when v_variant is null then '' else ' (' || initcap(v_variant) || ')' end,
      'price', v_price,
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

revoke all on function public.place_order(text, text, jsonb, text, text, text, text, timestamptz, text, text, integer) from public;
grant execute on function public.place_order(text, text, jsonb, text, text, text, text, timestamptz, text, text, integer) to anon, authenticated;

create or replace function public.set_user_role(
  p_user_id uuid,
  p_role public.app_role default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

revoke insert, update, delete on public.user_roles from authenticated;
revoke all on function public.set_user_role(uuid, public.app_role) from public;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;

-- Keep customer accounts out of the staff approval queue. Only accounts
-- created through the owner-access screen are eligible for approval.
create or replace function public.get_pending_users()
returns table (user_id uuid, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select au.id, au.email::text, au.created_at
  from auth.users au
  where au.raw_user_meta_data ->> 'account_type' = 'owner_access'
    and not exists (select 1 from public.user_roles ur where ur.user_id = au.id)
    and public.has_role(auth.uid(), 'admin')
  order by au.created_at desc;
$$;

create or replace function public.get_all_users_with_roles()
returns table (user_id uuid, email text, role public.app_role, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select au.id, au.email::text, ur.role, au.created_at
  from auth.users au
  join public.user_roles ur on ur.user_id = au.id
  where public.has_role(auth.uid(), 'admin')
  order by au.created_at desc;
$$;

revoke all on function public.get_pending_users() from public;
revoke all on function public.get_all_users_with_roles() from public;
grant execute on function public.get_pending_users() to authenticated;
grant execute on function public.get_all_users_with_roles() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end
$$;

commit;
