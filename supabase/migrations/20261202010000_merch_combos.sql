-- Combos (bundles such as the Diary + Pen Combo) get their own section in the shop.
-- Admins mark a product as a combo in the owner console's product editor.

alter table public.merch_products
  add column if not exists is_combo boolean not null default false;

update public.merch_products set is_combo = true where slug = 'xlri-diary-pen-combo';
