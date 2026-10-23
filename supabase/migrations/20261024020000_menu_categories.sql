-- Editable menu categories.
--
-- Categories used to be hard-coded in the app (menuData.ts), so adding or renaming
-- one needed a code change. They now live in menu_categories and admins manage
-- them in the owner console. Each belongs to the Jampot or the Bistro menu and to a
-- kitchen station. Items reference a category by id; deleting a category moves its
-- items to "no category", which the app shows as "Others".

begin;

create table public.menu_categories (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,59}$' and id <> 'others' and id <> 'all'),
  name text not null check (char_length(trim(name)) between 1 and 40),
  icon text not null default '' check (char_length(icon) <= 8),
  menu text not null default 'jampot' check (menu in ('jampot', 'bistro')),
  station text not null default 'B' check (station in ('A', 'B')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index menu_categories_name_uidx on public.menu_categories (menu, lower(trim(name)));
create index menu_categories_order_idx on public.menu_categories (menu, sort_order);

create trigger menu_categories_touch before update on public.menu_categories
  for each row execute function public.merch_touch_updated_at();

alter table public.menu_categories enable row level security;

create policy categories_public_read
  on public.menu_categories for select
  using (true);

create policy categories_admin_write
  on public.menu_categories for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.menu_categories from anon, authenticated;
grant select on public.menu_categories to anon, authenticated;
grant insert, update, delete on public.menu_categories to authenticated;

-- The categories the app shipped with, in the same order.
insert into public.menu_categories (id, name, icon, menu, station, sort_order) values
  ('coffee',         'Coffee Bar',       '☕', 'bistro', 'A', 1),
  ('desserts',       'Desserts',         '🍰', 'bistro', 'A', 2),
  ('fries-munchies', 'Fries & Munchies', '🍟', 'jampot', 'B', 1),
  ('maggi-starters', 'Maggi & Starters', '🍜', 'jampot', 'B', 2),
  ('eggs',           'Eggs',             '🥚', 'jampot', 'A', 3),
  ('grill',          'From the Grill',   '🥪', 'jampot', 'A', 4),
  ('pasta',          'Pasta',            '🍝', 'jampot', 'B', 5),
  ('chinese',        'Chinese',          '🥡', 'jampot', 'B', 6),
  ('momos',          'Momos',            '🥟', 'jampot', 'B', 7),
  ('hot-beverages',  'Hot Beverages',    '🫖', 'jampot', 'A', 8),
  ('cold-beverages', 'Cold Beverages',   '🧊', 'jampot', 'A', 9),
  ('mojitos',        'Mojitos',          '🍹', 'jampot', 'A', 10),
  ('burgers',        'Burgers',          '🍔', 'jampot', 'A', 11);

-- Items whose category no longer exists become uncategorised ("Others").
alter table public.menu_items alter column category drop not null;
update public.menu_items
set category = null
where category is not null and category not in (select id from public.menu_categories);

alter table public.menu_items
  add constraint menu_items_category_fkey
  foreign key (category) references public.menu_categories(id)
  on update cascade on delete set null;

create index if not exists menu_items_category_idx on public.menu_items (category);

commit;
