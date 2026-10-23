-- Public order tracking: a customer looks an order up with its code (F-xxxxxxxx for
-- food, M-xxxxxxxx for merch) AND the mobile number used on it. The tables stay
-- closed to anonymous reads; this function is the only door and returns a small,
-- customer-safe snapshot.

begin;

-- Throttle for the lookup. No grants: only the security-definer function touches it.
create table if not exists public.track_attempts (
  mobile text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists track_attempts_mobile_idx on public.track_attempts (mobile, attempted_at desc);
alter table public.track_attempts enable row level security;
revoke all on public.track_attempts from anon, authenticated;

create or replace function public.track_order(p_code text, p_mobile text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

commit;
