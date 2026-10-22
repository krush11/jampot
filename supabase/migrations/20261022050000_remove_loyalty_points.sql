-- Remove the loyalty programme (points and ordering streaks).
--
-- The old order trigger did two jobs: award points/streaks AND remember the
-- customer's name, mobile, hostel and email for checkout auto-fill. Only the
-- first goes away. The replacement keeps the saved details and the plain
-- order count and total spent, and drops the points, streak and last-order
-- columns together with the logic that wrote them.

begin;

drop trigger if exists on_order_loyalty on public.orders;
drop function if exists public.handle_order_loyalty();

create or replace function public.handle_order_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

revoke all on function public.handle_order_profile() from public;

create trigger on_order_profile
  after insert on public.orders
  for each row execute function public.handle_order_profile();

alter table public.profiles
  drop column if exists points,
  drop column if exists current_streak,
  drop column if exists longest_streak,
  drop column if exists last_order_date;

commit;
