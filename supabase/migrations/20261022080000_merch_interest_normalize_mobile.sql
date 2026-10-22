-- The same person can write their number with or without the country code
-- ("98765 43210", "+91 98765 43210", "09876543210"). Interest is stored against
-- the last 10 digits so one person counts once per size, however they type it.

begin;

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
$$;

commit;
