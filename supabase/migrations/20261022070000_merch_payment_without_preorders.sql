-- submit_merch_payment still carried a pre-order step (moving an order whose
-- pre-order stock had been set aside to "ready"). Pre-orders are gone, so the
-- "I've paid" step now only records the payment claim.

begin;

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

  return query select o.payment_status, o.status from public.merch_orders o where o.id = v_order.id;
end;
$$;

commit;
