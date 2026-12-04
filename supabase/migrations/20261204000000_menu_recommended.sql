-- "Certified Bangers ~ Highly Recommended" on the printed menu.
alter table public.menu_items add column if not exists is_recommended boolean not null default false;
