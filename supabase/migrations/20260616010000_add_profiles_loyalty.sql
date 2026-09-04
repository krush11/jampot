-- Student profiles + loyalty (points & ordering streak).
-- Safe to run multiple times.

-- ── Profiles ────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  mobile text,
  hostel text,
  points integer not null default 0,
  current_streak integer not null default 0,
  longest_streak integer not null default 0,
  last_order_date date,
  total_spent numeric not null default 0,
  total_orders integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

do $$ begin
  create policy "Users can view own profile" on public.profiles
    for select using (auth.uid() = id);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Users can update own profile" on public.profiles
    for update using (auth.uid() = id);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Users can insert own profile" on public.profiles
    for insert with check (auth.uid() = id);
exception when duplicate_object then null; end $$;

-- ── Auto-create a profile row when a user signs up ──────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Award points + update streak on every order placed by a logged-in user ──
-- Points: 4 per full ₹100 spent. Streak: consecutive calendar days (IST) with
-- at least one order. Runs as SECURITY DEFINER so it can update the profile
-- regardless of RLS, and so points can't be tampered with from the client.
create or replace function public.handle_order_loyalty()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pts        integer;
  prof       public.profiles%rowtype;
  order_date date := (new.created_at at time zone 'Asia/Kolkata')::date;
  new_streak integer;
begin
  if new.user_id is null then
    return new;
  end if;

  pts := floor(new.total_amount / 100) * 4;  -- 4 points per ₹100

  select * into prof from public.profiles where id = new.user_id;
  if not found then
    insert into public.profiles (id) values (new.user_id);
    select * into prof from public.profiles where id = new.user_id;
  end if;

  if prof.last_order_date is null then
    new_streak := 1;
  elsif prof.last_order_date = order_date then
    new_streak := prof.current_streak;          -- already ordered today
  elsif prof.last_order_date = order_date - 1 then
    new_streak := prof.current_streak + 1;       -- consecutive day
  else
    new_streak := 1;                             -- streak reset
  end if;

  update public.profiles set
    points         = points + pts,
    total_spent    = total_spent + new.total_amount,
    total_orders   = total_orders + 1,
    current_streak = new_streak,
    longest_streak = greatest(longest_streak, new_streak),
    last_order_date = order_date,
    full_name      = coalesce(nullif(new.customer_name, ''), full_name),
    mobile         = coalesce(nullif(new.customer_mobile, ''), mobile),
    hostel         = coalesce(nullif(new.hostel_name, ''), hostel),
    email          = coalesce(email, new.customer_email),
    updated_at     = now()
  where id = new.user_id;

  return new;
end;
$$;

drop trigger if exists on_order_loyalty on public.orders;
create trigger on_order_loyalty
  after insert on public.orders
  for each row execute function public.handle_order_loyalty();
