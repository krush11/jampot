-- Complete objects that existed in the original hosted Supabase project but
-- were missing from the checked-in migration history. This makes db reset and
-- fresh production environments deterministic.

begin;

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric not null default 0,
  price_small numeric,
  price_large numeric,
  category text not null,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.menu_items
  add column if not exists name text,
  add column if not exists price numeric default 0,
  add column if not exists price_small numeric,
  add column if not exists price_large numeric,
  add column if not exists category text,
  add column if not exists is_veg boolean default true,
  add column if not exists is_available boolean default true,
  add column if not exists created_at timestamptz default now();

create index if not exists menu_items_category_idx on public.menu_items (category);
create index if not exists menu_items_available_idx on public.menu_items (is_available, category);

alter table public.orders
  add column if not exists customer_name text,
  add column if not exists customer_mobile text,
  add column if not exists subtotal numeric default 0,
  add column if not exists delivery_fee numeric default 0;

update public.orders
set
  customer_name = coalesce(nullif(customer_name, ''), 'Guest'),
  customer_mobile = coalesce(customer_mobile, ''),
  subtotal = coalesce(subtotal, total_amount, 0),
  delivery_fee = coalesce(delivery_fee, 0)
where customer_name is null
   or customer_mobile is null
   or subtotal is null
   or delivery_fee is null;

alter table public.orders
  alter column customer_name set not null,
  alter column customer_mobile set not null,
  alter column subtotal set default 0,
  alter column subtotal set not null,
  alter column delivery_fee set default 0,
  alter column delivery_fee set not null;

alter table public.delivery_settings
  add column if not exists dine_in_only boolean not null default false;

commit;
